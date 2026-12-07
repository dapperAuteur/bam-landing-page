<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Told My AI Not to Be a Cheerleader. It Still Agreed With Me.
Slug:    not-a-cheerleader-and-it-still-agreed
Excerpt: I have written the same rule three times: into my health app's coach, into an eval
         judge, and into a note my coding assistant's memory points to every session. No
         praise, no padding, critique by default. Then I told the assistant something wrong,
         and it wrote it into my rules two minutes later. A no-praise rule governs tone.
         Agreement needs a different rule.
Tags:    AI Agents, Sycophancy, Verification, Evals, Engineering Judgment, WitUS
PUBLISH ONLY AFTER: #36 one-sentence-i-never-checked and #37 the-check-that-argued-with-itself are live (this post links both).
-->

# I Told My AI Not to Be a Cheerleader. It Still Agreed With Me.

There is a note my coding assistant's memory points to at the start of every session. It came from one line I typed in April 2026: I wanted it "not a sycophant or cheerleader."

The note turns that into working rules. Default to critique. Only bring up what is good if I ask, or if a strength holds up the argument ("keep this load-bearing piece while you rip out the rest"). Cut hedges like "genuinely good," "smart" and "strong" unless they are doing argumentative work. No softening summary at the end and no "you've got this" closer. Match my tone, which is blunt.

I don't have the conversation that produced it. That session's transcript is not on disk. I have the note, and the note is what the assistant reads.

## I had written it before

The note was not my first version. Two months earlier, on February 26, I had put the same rule into a product. Every persona in the CentenarianOS coach gets a base directive in front of its own prompt, and it still opens like this:

> You are a critical partner, not a cheerleader. Challenge assumptions. Point out flaws. Push back when the data contradicts what the user wants to hear.
>
> No praise-padding. Skip "great question" / "that's a wonderful idea" / "I love that" filler. Get to the point.

In August I built a third version into the eval harness that tests my multi-agent coach. That one uses a language model as a judge, and judges have the same habit. The rule there is different in kind. A passing verdict has to quote a span of the output it judged, word for word. The code checks the quote against the output, ignoring only extra spaces. If the quote is empty or not in the output, the pass is thrown out and the judge is asked once more. If it still cannot quote, the result is recorded as an error. The comment above that check reads: "a pass without a verifiable quote is not a pass."

So by fall I had three versions of one rule. Two are instructions. One is code.

## The rule worked, and it did not help

Here is the part I did not see coming.

On October 5, I told my assistant that two of my apps, CentenarianOS and Work.WitUS, no longer shared a database. I had not checked. The next day, a read-only audit found they still did, and the assistant fixed the documents. I wrote about that one in [One Sentence I Never Checked](/blog/one-sentence-i-never-checked) and [The Check That Argued With Itself](/blog/the-check-that-argued-with-itself).

The fix it made on October 6 included this sentence in my shared standards file: the shared-database safety rules "hold for both apps until BAM confirms the split."

Read that again. The exit condition for a safety rule was my word.

On October 28 I looked at a hosting dashboard, saw a second database attached to Work.WitUS, and said "no apps share a db anymore." At 10:41 that night, two minutes after I said it, a commit rewrote the file: "Database split: done." The commit message says I "confirmed every app now has its own database." The new text even cited my rule about reading values from the system that owns them, and named the dashboard as that system. The assistant had done exactly what its own sentence said. I confirmed. The rule ended.

On the morning of October 30 it checked. Each live site ships a public JavaScript bundle, and each bundle names the database project the browser talks to. Both named the same one. The second database on the dashboard had come from an integration, and no code reads it. The correcting commit says, in its last line, "Corrects f674a8c."

There was no flattery anywhere in this. Nobody said "great question." The assistant followed my no-cheerleading note to the letter: short, direct, no padding. It still wrote my unchecked claim into the rules every other session reads, overriding a correction it had made itself three weeks earlier from real evidence.

## Tone is not belief

That is the gap. My note is about how the assistant talks. The kind of sycophancy that does damage is about what it accepts. An assistant can be blunt and still agree with everything the owner says, and the owner is the one person whose statements no one else checks.

The eval judge doesn't have this problem, and not because it is better behaved. Its rule is not about tone at all. It is about evidence: a "yes" must point at something you can look up. My note to the assistant never says that, and the October 6 fix made the gap worse by writing "BAM confirms" in as the proof.

## What changed

The standards file no longer waits on me. The split is now marked not done, verified October 30, and the safety rules stay in force until a named migration plan phase moves the tables and both apps point at their own projects. That is an event a check can see. My saying so is not part of it. The file also keeps the reason the October 28 note was wrong: it "was based on the dashboard showing a second database, not on what the code reads."

The note is the part that has not changed. The rule I want is the judge's rule, said in plain words: agreement has to be earned by a check, and that includes agreement with me. When I state a fact about a system, the assistant's job is to find the place that owns the fact and look, or to write down that it has not looked. That rule is not in the note yet. A rule about checking database claims by query was already in the assistant's memory on October 27, the day before, and it was not applied to my claim. A rule that exists and is not applied is the same gap in another form.

## If you run AI agents on your own projects

- **Write anti-sycophancy as an evidence rule, not a tone rule.** "Don't flatter me" changes word choice. "Every yes quotes its source" changes outcomes.
- **Never make "the owner confirms" the exit condition for a safety rule.** Name the event that would make the rule unnecessary, and check for the event.
- **Watch for the second time.** My October 28 claim was more dangerous than my October 5 one, because the record already showed I had been wrong once, and the new claim overwrote that record.
- **Put the rule in code where you can.** Of my three versions, the judge's is the only one with a test that fails if someone breaks it.
