<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Wanted to Record My Tastings. The Hard Part Was Where the Files Live.
Slug:    a-private-link-that-never-expires-is-not-private
Excerpt: I asked my course platform for a way to record my own tastings, audio or video, that nobody else could
         see. The recorder already existed. What took the work was privacy: a file host's private links never
         expire on my plan, so the app never shows one.
Tags:    Learn.WitUS, Better Vice Club, Security, Cloudinary, Building in Public
PUBLISH ONLY AFTER: witus-learn task 486 (`bundle/check-and-semver-2026-12-22`) is merged with a green Production deploy, because that deploy is the first to carry the new Cloudinary key (the key changed four minutes after the 2026-12-22 merge's deploy began), so recording works in production only from then. Done 2026-12-22: tasks 483 and 485 (merged, migration 0092 run), and task 484 (`pnpm check:cloudinary-private --env .env.prod` passed every step; "What the real service said" now carries that result). Never mention money, membership or a co-op. BAM writes the synopsis.
-->

# I Wanted to Record My Tastings. The Hard Part Was Where the Files Live.

I taste a lot of coffee, chocolate and wine for Better Vice Club, the tasting school on my course platform, and I write each tasting down in the journal the app gives every learner. What I wanted next was a recording: thirty seconds of me saying what I smell before I have the words tidied up, or a video of a pour. And I wanted it for me alone. Not for learners, not for the admins of other schools on the platform.

The recorder already existed. Teachers on Learn.WitUS record lessons in the browser, audio or video. A take is saved on the phone first, so a dropped signal loses nothing. A long take is split into parts under the file host's 99 MB upload cap, and the parts upload when the phone is back online. Pointing that at a journal entry would have taken an afternoon.

It would also have been wrong, and the reason is the whole post.

## A lesson recording is meant to be public

The lesson recorder uploads to Cloudinary as ordinary public files, at readable addresses built from the course and lesson names. That is correct for a lesson, which learners are supposed to hear. For a tasting it fails twice. Anyone who has the link can play it. And an address built from words can be guessed. If a tasting-room host or a friend at the table is on the recording, they are exposed too.

Cloudinary has a private type for this, called "authenticated." A file uploaded that way does not play from its plain address. It plays only from a link the server signs with the account's secret. The catch is in the same documentation. A signed link "doesn't prevent link sharing. Once a URL is exposed (e.g., on your website), anyone with it can access the asset." Access that expires is token-based, and that needs Cloudinary's Advanced plan or higher, which I'm not on (Cloudinary, n.d.-c).

So a signed link is a key that never stops working. That set the design rule. **The app never writes a playable link into a page.**

## How the app keeps the key in its pocket

The player on my entry page points at the app, not at Cloudinary. When it asks for a recording, the app checks that the request is mine, then redirects to a freshly signed link, and tells the browser not to cache the answer. The page source, the printable journal and the data export never contain a Cloudinary address. A test checks the page for one.

The upload runs the same way. My phone asks the app to sign an upload, and the app picks the file name: two random IDs, nothing that says which tasting it is. The signature binds the upload to that exact name and to the private type, so the phone can't quietly change either. The phone then sends the file straight to Cloudinary and passes Cloudinary's reply back to the app. Every reply carries Cloudinary's own signature over the file name and version (Cloudinary, n.d.-d). The app checks that signature before it records anything, so a forged "I uploaded it" gets refused. That case has a test too.

Deleting works in the same order. The app asks Cloudinary to destroy each file first and removes its own record only after Cloudinary confirms. It also destroys every part a take could have had, by name, not just the parts it knows arrived. If a phone lost its connection between an upload and its report, the file still goes.

Everyone else gets a 404, including a learner who guesses the address of one of my recordings. That learner sees the same page they always saw. The panel only shows up on my own entries.

## The documentation example that did not add up

I didn't use Cloudinary's software kit. The signing is three small hashes, and I wanted each one pinned to Cloudinary's own worked examples in tests. Two of the three reproduced exactly: the upload signature (Cloudinary, n.d.-a) and the signed-link signature (Cloudinary, n.d.-b). The third didn't. The page on checking an upload's reply hashes `public_id=sample&version=1315060510` with the example secret `abcd` and prints `b4ad47fb4e25c7bf5f92a20089f9db59bc302313`. The SHA-1 of that string with the secret appended is `912d90b6fe28aa6820cf928bc440a65a0f36e002`. On top of that, the page's prose says the result is hexadecimal, while its own code sample encodes it in base64 (Cloudinary, n.d.-d).

When an example disagrees with its own input, the example stops being an authority, and the real service takes over. So the app accepts either encoding. A check script uploads one second of silence as a private file and reports which encoding Cloudinary actually sent.

## What the real service said

The first run of that check stopped at step one. The API key the app had could delete a file but not upload one. Cloudinary answered "Request forbidden due to missing permissions (actions=["create"])." The signing was right: the same key's signed delete went through, and Cloudinary rejects a bad signature outright. The key just didn't have permission to upload.

Nothing in the app had ever used that key with its secret. Lesson media goes through an unsigned upload preset. A key without upload permission had sat in the settings for months without anyone noticing, and the first feature that needed it found the problem in one command. I made a new key that can upload and ran the check again.

The second run caught a mistake in my own check. Step three asks whether the file's plain address is refused, and the address played. But the address I had tested was the one Cloudinary sends back after an upload, and for a private file that address already carries a signature. My check was testing a signed link and calling it plain. The phone throws that returned address away, so it never reaches the app's server or database, but the check had trusted it. The fixed check builds the addresses a stranger could build without the secret, four of them, and all four answer 404. The signed link plays, both deletes report correctly, and the reply signature arrives in hex, which settles the documentation's disagreement.

## Three things worth stealing

1. **A private link that never expires is a password you can't change.** If your storage can't expire its links, don't hand the link out. Put a door in front of it that checks who's asking, and redirect from there.
2. **Make the storage prove what the client claims.** If an upload goes straight from the browser to storage, have the storage sign its reply and check that signature on the server before you write a row.
3. **Test against the real service once, on purpose, with something disposable.** One second of silence, uploaded and deleted, caught a missing permission and a wrong assumption in my own check. Every test on my laptop passed right over both.

## References

Cloudinary. (n.d.-a). *Generating authentication signatures*. Cloudinary Documentation. Retrieved December 22, 2026, from https://cloudinary.com/documentation/authentication_signatures [Found with AI]

Cloudinary. (n.d.-b). *Generating delivery URL signatures*. Cloudinary Documentation. Retrieved December 22, 2026, from https://cloudinary.com/documentation/delivery_url_signatures [Found with AI]

Cloudinary. (n.d.-c). *Media access methods*. Cloudinary Documentation. Retrieved December 22, 2026, from https://cloudinary.com/documentation/control_access_to_media [Found with AI]

Cloudinary. (n.d.-d). *Verifying response signatures*. Cloudinary Documentation. Retrieved December 22, 2026, from https://cloudinary.com/documentation/response_signatures [Found with AI]
