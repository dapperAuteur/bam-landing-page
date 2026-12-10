<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Went Looking for More Library Cards. The Big Systems Had Stopped Selling Them.
Slug:    more-library-cards-fewer-doors
Excerpt: I asked for a list of library cards I could get without living nearby, the reciprocity
         programs, and the apps that stream movies and music on a card. The answer was mostly
         closed doors. Houston and Orlando stopped selling cards to outsiders, and the cards still
         sold often leave the streaming apps out. Here is what is left, what it costs, and the
         admin page that now tracks it.
Tags:    Libraries, Research, Stream.WitUS, Learn.WitUS, AI Agents, WitUS
PUBLISH ONLY AFTER: stream-witus task 27 (`feat/library-cards-reference`) is merged with its Production deploy green, and witus-learn task 452 (`bundle/rebuild-rows-and-roadmap-2026-12-09`) is merged and deployed, because the post says the page and the link exist. Rewrite "Where it stands" on the day.
-->

# I Went Looking for More Library Cards. The Big Systems Had Stopped Selling Them.

On December 9, 2026, I asked my assistant for three things. How to get more library cards, free and easy, when I do not live in the area. Which libraries offer reciprocity. And which apps, like Libby, stream movies, music and other media on a library card. I wanted the result as a page in the admin of Stream.WitUS, my media app, with a link from Learn.WitUS so I could reach it from where I spend my days. The point is to find and track content for Stream.WitUS without paying for a dozen subscriptions.

The research came back the same evening: 39 entries, 27 of them libraries, 3 reciprocity programs, 9 apps. Thirty-three were read on the institution's or the vendor's own page. Six could not be, because the page refused the fetcher, and those are marked reported, not verified. What the entries said surprised me, so here it is.

## Indiana first

I live in Marion County, and my home card is the Indianapolis Public Library. That card is good. It gives 20 Libby titles at a time, 10 Hoopla borrows a month and 30 Kanopy tickets a month, with most films costing 2 to 4 tickets (Indianapolis Public Library, n.d.-b, n.d.-c). The question was what a second card would add.

Indiana has two statewide routes. The first is the Public Library Access Card, the PLAC. Any holder of a valid Indiana library card can buy one for $70 a year, and the Indiana Library and Historical Board voted on November 18, 2026 to keep the price at $70 for 2027 (Indiana State Library, 2026a). It lets you borrow directly from any public library in the state. But the State Library's own FAQ answers the digital question plainly: "E-books, databases and other online resources are licensed locally for the home users of that library and may not be available to PLAC holders" (Indiana State Library, 2026b). Each library decides. Allen County says PLAC patrons may not use Libby, Kanopy or Udemy (Allen County Public Library, n.d.). Evansville says the opposite for two of the three: a PLAC there unlocks Libby and Kanopy, while "Hoopla is not available via PLAC cards due to licensing requirements" (Evansville Vanderburgh Public Library, n.d.).

The second route is free. Indiana's reciprocal borrowing covenant lets a patron of a participating library show their home card, in person, at any other participating library and get a card there at no cost (Clifton, 2022). The signatory list, revised July 2024, has 173 entries (Indiana State Library, 2024). The Indianapolis Public Library is not one of them. Neither are Hamilton East, Carmel Clay or Speedway. So my card earns nothing under the covenant, while a neighbor in Greenwood or Johnson County, whose libraries signed in 1995 and 2016, can walk into 173 libraries with theirs. For me the paid card is the route, and the one place it clearly buys streaming is Evansville.

## The national picture is a closing door

For years the usual advice was to buy a non-resident card from a big city system that sold them to anyone in the country. That advice is mostly out of date.

Houston stopped renewing out-of-state cards on April 7, 2025 (Houston Public Library, 2025). Orlando's Orange County Library System stopped selling new fee cards on July 31, 2026, and said why: the annual fee no longer covers the cost of library services, "especially digital materials" (Orange County Library System, 2026). Brooklyn's out-of-state card is gone too; its Welcome Card is free, but only for New York State residents (Brooklyn Public Library, n.d.). Philadelphia is reported to have stopped as well, but its page refused the fetcher, so that one stays unverified.

The systems that still sell a card often keep the expensive apps back. Enoch Pratt in Baltimore sells an out-of-state account for $50 and says "Out of state accounts are not eligible to use Pratt's digital library resources or databases that require a Pratt library card" (Enoch Pratt Free Library, n.d.). Monroe County in Rochester, New York sells a $25 card that works in Libby, and "Hoopla and Kanopy are not available to Out of County Card holders" (Monroe County Library System, n.d.).

The reason is in how the apps are sold to libraries. Kanopy sells itself to libraries as pay-per-use, "Pay only for watched titles" (Kanopy, n.d.). Hoopla lets libraries "set patron borrows, price limits, and cap spending" (Hoopla, n.d.). Every film an outsider watches is a bill the home library pays. Libby is the app that most often survives on a paid card: Monroe County, Fairfax and Evansville's PLAC all keep it.

## What still works

Three programs read today still sell digital access to someone who lives nowhere near them.

- **Virginia Beach.** Since July 1, 2026, a non-resident pays $15 for three months or $60 for twelve, and the page names all three apps: Hoopla, Libby and Kanopy. New non-resident cards "may be purchased online" (Virginia Beach Public Library, 2026; City of Virginia Beach, 2026). The page sets no geographic limit, and it does not promise one either. I will try the form before I count on it.
- **Fairfax County.** Anyone with a US address can apply online for $50 a year, and Libby is on the page. Hoopla and Kanopy are not named, so I do not know whether they come with it (Fairfax County Public Library, n.d.).
- **Hawaii.** $25 buys a five-year non-resident card with Libby and Kanopy at 9 tickets a month. You have to walk into a branch with identification to get it (Hawaii State Public Library System, n.d.-a, n.d.-b). That is the cheapest card on the list and the hardest to collect from Indiana.

And one Indiana program: a $70 PLAC used at Evansville adds a second Libby collection and Kanopy. Hoopla, with its music, stays the hard one. Of the programs read today, Virginia Beach is the only one whose page names Hoopla for a paid outsider.

## The page I asked for

The page lives in the admin of Stream.WitUS. Each entry carries who qualifies, the fee in the page's own words, how to apply, whether it carries Hoopla, Kanopy or Libby, whether that means movies or music, the source URL and the date it was read. Beside each entry is a small tracker: none, want, applied, have, expired. It is stored in the app's settings table, so it survives a redeploy, and every change is logged like the rest of the admin.

The top of the page says how the list was found. Web search found the leads, including the aggregator lists people pass around, which were used only as pointers. Each entry marked verified was then read on the institution's own page. No AI tool, chatbot answer or AI-written page is a source, and a test fails if an entry's source is not an https address or if anything in the data looks like an email address. I removed one institution's contact address from the data for that reason; the entry now says to find it on the page.

Six entries are marked reported. Carmel Clay, Charlotte Mecklenburg, Queens, the New York Public Library, Philadelphia and Lake County returned a 403, an empty page or a reset to the fetcher. The research did not try to get around any of those. The entries say so and point me at the page to read myself.

The link from Learn.WitUS is an owner-only item in its admin menu, opening in a new tab. That menu had never pointed outside the site before, so it needed a way to say "this one leaves the site," and now it has one.

## What is not settled

- Whether the Indianapolis Public Library lets a PLAC or non-resident cardholder use Hoopla and Kanopy. Its pages say only "using your Library card."
- Whether Virginia Beach's online form accepts an out-of-state address.
- Where the Speedway Public Library's website is. Speedway has its own library district and its residents are excluded from the Indianapolis free card (Indianapolis Public Library, n.d.-a), and the site did not resolve.
- The covenant list is dated July 2024; a library may have joined or left since.

## Where it stands (December 9, 2026)

The Stream.WitUS page is on a branch waiting to merge. The Learn.WitUS link is in a bundle waiting with it. Nothing has been applied for, and no form has been filled.

## Three things worth stealing

- **Ask for the fee in the page's own words, with the date.** "$70" means nothing without "2026" beside it. Three of the programs above changed in the last two years.
- **Mark what the fetcher could not read.** A blocked page is a fact about the page, not a fact about the library. Keep the two apart, and never route around a block.
- **Track the state, not the list.** A list of 39 cards is research. "Want, applied, have, expired" beside each one is a plan.

## References

Allen County Public Library. (n.d.). *Borrowing*. https://www.acpl.lib.in.us/borrowing

Brooklyn Public Library. (n.d.). *Welcome Card FAQ*. https://www.bklynlibrary.org/use-the-library/ecard-faqs

City of Virginia Beach. (2026, June 25). *New fees/rates effective July 1*. https://virginiabeach.gov/connect/blog/new-fees-rates-effective-july-1

Clifton, J. (2022, June 23). Maximize your borrowing potential through Indiana's reciprocal borrowing program. *Indiana State Library Blog*. https://blog.library.in.gov/maximize-your-borrowing-potential-through-indianas-reciprocal-borrowing-program/

Enoch Pratt Free Library. (n.d.). *Out of state, visitors, & PC access cards*. https://www.prattlibrary.org/library-cards/out-of-state-visitors-pc-access-cards

Evansville Vanderburgh Public Library. (n.d.). *Applying for your library card*. https://www.evpl.org/card

Fairfax County Public Library. (n.d.). *Non-resident library card application*. https://www.fairfaxcounty.gov/library/non-resident-library-card-application

Hawaii State Public Library System. (n.d.-a). *Get a new library card*. https://www.librarieshawaii.org/how-do-i/use-the-library/get-a-new-library-card/

Hawaii State Public Library System. (n.d.-b). *Kanopy: Stream movies*. https://www.librarieshawaii.org/kanopy-stream-movies/

Hoopla. (n.d.). *About Hoopla for libraries*. https://library.hoopladigital.com/about/

Houston Public Library. (2025). *Out-of-state library cardholder update*. https://houstonlibrary.org/blogs/system/out-of-state-library-cardholder-update

Indiana State Library. (2024, July 2). *Statewide Reciprocal Borrowing Covenant libraries* [PDF]. https://www.in.gov/library/files/StatewideRBCovenants.pdf

Indiana State Library. (2026a). *Public Library Access Card (PLAC) rules*. https://www.in.gov/library/services-for-libraries/ldoresources/placrules/

Indiana State Library. (2026b). *Indiana Public Library Access Card (PLAC) FAQ* [PDF]. https://www.in.gov/library/files/PLACPamphlet2027.pdf

Indianapolis Public Library. (n.d.-a). *Get a library card*. https://www.indypl.org/get-a-library-card

Indianapolis Public Library. (n.d.-b). *Movies & TV: Download & stream*. https://indypl.org/books-movies-music/download-stream/movies-tv

Indianapolis Public Library. (n.d.-c). *eMaterials*. https://www.indypl.org/ematerials

Kanopy. (n.d.). *Kanopy streaming services for libraries and academia*. https://lib.kanopy.com/

Monroe County Library System. (n.d.). *Out of county residents*. https://libraryweb.org/using_the_library/out-of-county-residents/

Orange County Library System. (2026, July 31). *Frequently asked questions*. https://ocls.org/using-library/frequently-asked-questions

Virginia Beach Public Library. (2026). *Non-Virginia Beach resident cardholders*. https://libraries.virginiabeach.gov/books-more/non-resident-cardholders
