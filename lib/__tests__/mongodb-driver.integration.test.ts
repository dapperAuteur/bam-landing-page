import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoClient, ObjectId, type Db } from "mongodb";
import { checkGuessLimit, reserveGuess, ACCESS_ATTEMPTS_COLLECTION } from "../access/guess-limit";
import { createClientSession, validateClientSession } from "../auth/client-auth";
import { checkDownloadRateLimit, recordDownload } from "../utils/download-rate-limit";
import { rebuildPhotoUsage, recordPostPhotoUsage, releasePostPhotoUsage } from "../photos/references";
import { ACCESS_ATTEMPT_INDEXES, TTL_SECONDS, planIndexes } from "../../scripts/lib/access-attempt-indexes.mjs";

/**
 * The app's own database helpers run against a real MongoDB server, not a mock. Every other test
 * mocks `@/lib/db/mongodb`, so a driver upgrade (mongodb 6 to 7 on 2026-12-13) would otherwise
 * be checked only by the type checker. This file covers the call shapes the app relies on:
 * ObjectId from a hex string, insert/find/update/delete results, an upsert with $setOnInsert,
 * countDocuments, aggregate, bulkWrite, a TTL index, and a cursor long enough to need getMore
 * (driver 7 dropped the default getMore batchSize of 1000).
 *
 * SKIPPED unless MONGODB_TEST_URI is set, and it refuses any host but this machine: it creates a
 * throwaway database and drops it at the end, so it must never point at Atlas. To run it:
 *
 *   mkdir -p /tmp/bam-landing-it && mongod --dbpath /tmp/bam-landing-it --port 27099 --bind_ip 127.0.0.1
 *   MONGODB_TEST_URI=mongodb://127.0.0.1:27099 npx vitest run lib/__tests__/mongodb-driver.integration.test.ts
 */
const uri = process.env.MONGODB_TEST_URI;

function isLocalHost(connectionString: string): boolean {
  try {
    const { protocol, hostname } = new URL(connectionString);
    return protocol === "mongodb:" && ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
  } catch {
    return false;
  }
}

describe.skipIf(!uri)("mongodb driver against a local server", () => {
  let client: MongoClient;
  let db: Db;

  beforeAll(async () => {
    if (!uri || !isLocalHost(uri)) {
      throw new Error("MONGODB_TEST_URI must be a mongodb:// URI on 127.0.0.1 or localhost");
    }
    // Signs the portal session token in createClientSession. Test-only value.
    process.env.JWT_SECRET = "test-only-driver-integration-secret";
    client = new MongoClient(uri);
    await client.connect();
    db = client.db(`bam_landing_it_${Date.now()}`);
  });

  afterAll(async () => {
    if (db) await db.dropDatabase();
    if (client) await client.close();
  });

  it("answers the health route's ping", async () => {
    const result = await client.db().admin().command({ ping: 1 });
    expect(result.ok).toBe(1);
  });

  it("finds, updates and deletes by an ObjectId built from a hex string, as the admin routes do", async () => {
    const submissions = db.collection("workout_feedback");
    const { insertedId } = await submissions.insertOne({ name: "Test", createdAt: new Date() });
    expect(insertedId).toBeInstanceOf(ObjectId);

    const id = insertedId.toHexString();
    expect(ObjectId.isValid(id)).toBe(true);
    expect(await submissions.findOne({ _id: new ObjectId(id) })).toMatchObject({ name: "Test" });

    const updated = await submissions.updateOne({ _id: new ObjectId(id) }, { $set: { status: "read" } });
    expect(updated).toMatchObject({ acknowledged: true, matchedCount: 1, modifiedCount: 1 });

    const deleted = await submissions.deleteOne({ _id: new ObjectId(id) });
    expect(deleted.deletedCount).toBe(1);
  });

  it("no longer accepts a number as an ObjectId (bson 7); route ids are strings, so isValid filters it out", () => {
    expect(ObjectId.isValid(123 as unknown as string)).toBe(false);
    expect(() => new ObjectId(123 as unknown as string)).toThrow();
  });

  it("reads a cursor past one batch in full, with sort and limit", async () => {
    const rows = db.collection("cursor_rows");
    await rows.insertMany(Array.from({ length: 2500 }, (_, n) => ({ n })));
    expect(await rows.find({}).toArray()).toHaveLength(2500);
    const top = await rows.find({}).sort({ n: -1 }).limit(3).toArray();
    expect(top.map((r) => r.n)).toEqual([2499, 2498, 2497]);
    expect(await rows.countDocuments({ n: { $gte: 2000 } })).toBe(500);
  });

  it("groups with aggregate, as the stats routes do", async () => {
    const forms = db.collection("education_submissions");
    await forms.insertMany([{ status: "new" }, { status: "new" }, { status: "read" }]);
    const counts = await forms
      .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { _id: 1 } }])
      .toArray();
    expect(counts).toEqual([
      { _id: "new", count: 2 },
      { _id: "read", count: 1 },
    ]);
  });

  it("creates the access_attempts indexes from scripts/lib/access-attempt-indexes.mjs, and the planner then sees them", async () => {
    const attempts = db.collection(ACCESS_ATTEMPTS_COLLECTION);
    // The .mjs specs infer as a union with optional keys, so name the shape createIndex takes.
    for (const spec of ACCESS_ATTEMPT_INDEXES) await attempts.createIndex(spec.key as Record<string, 1>, spec.options);
    const indexes = await attempts.indexes();
    expect(indexes.find((i) => i.name === "at_ttl")?.expireAfterSeconds).toBe(TTL_SECONDS);
    expect(planIndexes(indexes).map((step: { action: string }) => step.action)).toEqual(["present", "present", "present"]);
  });

  it("reserves, counts and releases access-code guesses (lib/access/guess-limit.ts)", async () => {
    const resource = { kind: "gallery" as const, id: "it-gallery" };
    const reservation = await reserveGuess(db, resource, "ip-hash-a");
    expect(reservation.limited).toBe(false);
    expect(await db.collection(ACCESS_ATTEMPTS_COLLECTION).countDocuments({ resourceId: "it-gallery" })).toBe(1);
    if (!reservation.limited) await reservation.release();
    expect(await db.collection(ACCESS_ATTEMPTS_COLLECTION).countDocuments({ resourceId: "it-gallery" })).toBe(0);
    expect(await checkGuessLimit(db, resource, "ip-hash-a")).toEqual({ limited: false });
  });

  it("stores and validates a portal session (lib/auth/client-auth.ts)", async () => {
    const { token } = await createClientSession(db, "it-project", "code-tag", "ip-hash-b");
    expect(await validateClientSession(db, token)).toMatchObject({ projectId: "it-project" });
  });

  it("counts gallery downloads through an upsert with $setOnInsert (lib/utils/download-rate-limit.ts)", async () => {
    await recordDownload(db, "it-gallery", "203.0.113.9");
    await recordDownload(db, "it-gallery", "203.0.113.9");
    expect(await checkDownloadRateLimit(db, "it-gallery", "203.0.113.9", 3)).toEqual({ allowed: true, remaining: 1 });
    await recordDownload(db, "it-gallery", "203.0.113.9");
    expect(await checkDownloadRateLimit(db, "it-gallery", "203.0.113.9", 3)).toEqual({ allowed: false, remaining: 0 });
  });

  it("keeps a library photo's usedIn.blogs in step with a post, then rebuilds it with bulkWrite (lib/photos/references.ts)", async () => {
    const photos = db.collection("photos");
    const { insertedId } = await photos.insertOne({
      cloudinaryId: "bam-photography/library/it/one",
      originalUrl: "https://res.cloudinary.com/demo/image/upload/v1/it-one.jpg",
      usedIn: { galleries: [], blogs: [], portfolio: false },
      updatedAt: new Date(),
    });
    const post = { slug: "it-post", photoIds: [insertedId.toHexString()] };
    await db.collection("blog_posts").insertOne(post);

    await recordPostPhotoUsage(db, post);
    expect((await photos.findOne({ _id: insertedId }))?.usedIn.blogs).toEqual(["it-post"]);

    await releasePostPhotoUsage(db, "it-post");
    expect((await photos.findOne({ _id: insertedId }))?.usedIn.blogs).toEqual([]);

    const recount = await rebuildPhotoUsage(db);
    expect(recount).toMatchObject({ photos: 1, changed: 1, blogLinks: 1 });
    expect((await photos.findOne({ _id: insertedId }))?.usedIn.blogs).toEqual(["it-post"]);
  });
});
