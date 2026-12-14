<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Eighteen Stops Between a Truck Compound and a Green Book Cafe
Slug:    eighteen-stops-between-a-truck-compound-and-a-green-book-cafe
Excerpt: I had a basketball broadcast at Purdue on a Friday night. That morning I had a field
         guide to 18 Black history stops between Indianapolis and the arena, with every fact
         read on a page that day. The most useful lines in it say "Not found."
Tags:    Learn.WitUS, Field Research, Green Book, Purdue, Black History, Sources, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
GATE CLEARED 2026-12-14: BAM said what he captured ("captured images of Black Cultural Center, The XXX burger restaurant, basketball arena, drone footage of athletic facilities"; "visited and need to go back"; the restaurant confirmed as Triple XXX in West Lafayette). "What I brought back" says only that. The drone footage is left out until BAM says the post may name it (witus checklist 0y). Photos only of places, no faces or house numbers without consent. Facts for the 18 stops come from witus-learn `content/road-trip/2026-12-11-purdue-lafayette-field-guide.md` (gitignored), re-fetched 2026-12-13; the two Triple XXX sources were fetched 2026-12-14. Links nothing.
-->

# Eighteen Stops Between a Truck Compound and a Green Book Cafe

On Friday, December 11, I worked a basketball broadcast at Mackey Arena on the Purdue campus in West Lafayette, Indiana, about 65 miles northwest of Indianapolis.

That morning I asked for a field guide. I wanted the Black history places on and around campus and on the road up, each one tied to the lessons it serves in my courses on Learn.WitUS, with what to shoot in 360 and what to record in audio. By late morning I had it: 18 stops, a map pin for each, the questions to ask at each one, and a list of everything that could not be found.

This post is about how it was made, and why the empty answers are the best part of it.

## How it was built

Three researchers worked at the same time. Each was an AI helper with one slice: the campus, the town (Lafayette and West Lafayette off campus), and the road from Indianapolis. They followed the same rules as my October road-trip guide:

- **Every fact comes from a page read that day.** Search-engine summaries were used only to find pages, never as the fact itself.
- **Every stop gets a pin, looked up that day,** with OpenStreetMap's address search, one request per second. Drive and walk times come from an open routing engine. Sunrise and sunset come from a public sunrise API, because most stops are outdoors.
- **Anything that would not load is written "Not found."** Nothing gets filled in from memory.

Every request said where it came from, with my learning platform's name as the User-Agent.

## The 18 stops

- **On the way out (US-52):** 1, the Sugar Creek Community marker and the "Colored Cemetery" near Thorntown.
- **On campus:** 2, the Black Cultural Center; 3, the Parker Halls, named for the two sisters who fought to live in student housing in 1946 and 1947; 4, the Purdue Archives; 5, the route of the May 1968 march; 6, Lambert Fieldhouse and Ross-Ade Stadium; 7, Mackey Arena and the 1968 Black Salute; 8, Mackey Arena's broadcast compound.
- **In town:** 9, Bethel A.M.E. Church; 10, the county library's local history room and the county historical association's genealogy center; 11, Greenbush Cemetery; 12, the Lincoln School site and the North End; 13, the Pekin Cafe; 14, the Hanna Community Center; 15, Second Baptist Church; 16, the Buddell and Elizabeth Sleeper House (optional, a private home).
- **On the road home (US-231 and I-74):** 17, Bethel A.M.E. Church and the Speed Cabin site in Crawfordsville; 18, the Herman B Wells marker in Jamestown.

## Stop 8: the truck compound

Stop 8 is my own job. A broadcast is produced from trucks parked outside the arena, and the signal has to get from the cameras to the trucks and out of the building.

The guide could not say where the trucks park, how the signal leaves the building, or who the arena's broadcast contact is. No page it read that day said. So each one is marked "to confirm."

That is exactly what my own arena-transmission course tells a crew member to do: draw the path on a map, write "to confirm" on every link you have not seen, and then ask. The guide's blank answers at my own workplace were the right answers.

## Stop 13: the Green Book cafe

The Green Book was a travel guide that listed hotels, restaurants, taverns and other places that would serve Black travelers. Indiana's own survey of the state's Green Book sites covers 1936 to 1967 (Borland & Linebarger, 2025).

Two editions with Indiana listings are on the Internet Archive, from 1940 and 1949. In both, Lafayette has exactly one entry, under Taverns: the Pekin Cafe.

- **1940, page 12:** Pekin Cafe, at 1624 Salem Street (Green, 1940).
- **1949, page 29:** Pekin Cafe, at 1702 Hartford Street (Green, 1949).

Neither edition lists a hotel or a tourist home in Lafayette. The book offered a Black traveler a tavern in town and no bed.

### The number the machine got wrong

The Internet Archive also has a machine-read text of each page. For the 1940 page, that text turns the name into "i skin fate" and the address into "1004 Salem St." The picture of the page says 1624. I opened both page images myself while writing this post, to check what the guide said. The picture wins.

My Green Book course warns students about exactly this: a typed copy of a page is not the page. If the guide had trusted the text file, it would have sent me to the wrong house.

### Two addresses, one block apart

Indiana's survey dates the cafe to 1624 Salem Street for 1939 and 1940, and to 1702 Hartford Street for 1941 and 1946 to 1951 (Borland & Linebarger, 2025, PDF p. 111). The two addresses are about a block apart.

Purdue's own history, in a book excerpt published by Purdue University Press, says the 1949 guide lists only one business in Lafayette open to African Americans, the Pekin Cafe at Seventeenth and Hartford, "in the heart of the segregated African American neighborhood" (Purdue University Press, 2021a). The same excerpt describes a test run in 1947 by a student committee at a campus church: of nineteen restaurants, five refused to serve Black students and six served them but were rude about it, three movie theaters seated them only in the balconies, and no barbershop in Lafayette, West Lafayette or at Purdue would cut their hair (Purdue University Press, 2021a).

### Where "only" needs a footnote

The stop's title in the guide calls the Pekin "Lafayette's only Green Book listing." That is true of the two editions I could read. Indiana's survey, which went through every edition, also lists the Green Acres Motel, "Highway 52, North," Lafayette, from 1957 to 1967 (Borland & Linebarger, 2025, PDF p. 111). Those later editions are not on the Internet Archive, and the listing gives no street address, so the guide marked it "Reported" and did not make it a stop. The honest sentence is "the only one in the editions I could open."

## The road had no Green Book stop

The road researcher checked the towns on and near the drive for listings: Lebanon, Thorntown, Frankfort, Crawfordsville, Zionsville and Whitestown. The 1938 edition has no Indiana section at all (Green, 1938). The 1940 and 1949 editions list nothing in those towns. Indiana's survey counts 197 entries in every edition across 22 towns, and none of them is in those six towns (Borland & Linebarger, 2025, PDF pp. 104 to 105).

So there is no Green Book stop between Indianapolis and Lafayette, on I-65 or on US-52. The guide says so instead of finding something to put there.

It also caught two false hits. The "Lebanon" tourist homes in the 1949 edition are in Lebanon, Missouri. And a Lafayette in Louisiana shares the same machine-read text.

## Stop 5: the march with nine demands

Purdue University Press published an excerpt from a Purdue history about May 1968. "On an overcast morning in May 1968, 129 students from the Black Student Union assembled at the steps of the Administration Building," and placed bricks on the steps of Hovde Hall (Purdue University Press, 2021b). They brought a petition with nine demands:

1. Recruit qualified Black professors for the 1968 to 1969 school year.
2. Integrate the History Department's U.S. history courses.
3. Integrate student organizations right away.
4. Offer courses on Black culture.
5. Include Black arts in the music and art appreciation courses.
6. Make a public list of housing that discriminates.
7. Integrate the administration with "more than a token" number.
8. Make sure Black professors do not meet discrimination in finding housing.
9. Require a core course "dealing with distortion" for all students.

Marion Blalock, who graduated in 1969, remembered the walk from Stewart Center: "we got in a single line, with our bricks in our paper bags, and one by one we marched to Hovde Hall. . . . Single file. Quietly." (Purdue University Press, 2021b).

The guide's shot list for this stop is the walk itself, filmed in silence at the marchers' pace. Its "Not found" list is just as useful: the exact date in May, which door they left from, whether anything marks the march today, and what the administration wrote back. Purdue's online archive finding aids refused the researcher's requests, so those answers wait for the reading room.

## What was rejected

Some stops would have made a better story. They are not in the guide because nobody could show a page.

- **Negro Leagues games at Columbian Park.** No source the researchers found documents a game there. Searches turned up Indianapolis parks only. (The park does have a sourced Black history fact: it was one of the grounds for Emancipation Day picnics, so that went into another stop.)
- **A Chitlin' Circuit room.** No page said touring Black performers played the Long Center or any other Lafayette theater. The only theater fact with a source is the 1947 test: balcony seats only.
- **The employers of the Great Migration.** No page named a Lafayette employer that hired Black workers who arrived in those years. It became a question to ask at the library.

## The lesson

A tour is a research product. A list of 18 places looks finished whether or not anyone checked them. What makes this one trustworthy is the other list: every "Not found," every page that would not open, every stop turned down for want of a source.

Those empty answers are also the work for the day. They are the questions I carry to the people I meet: Who ran the Pekin Cafe? What stands at 1702 Hartford now? Where do the trucks park?

## What I brought back

I got to fewer stops than the guide lists, and I need to go back. Here is what I came home with.

- **Stop 2, the Black Cultural Center.** Images of the center.
- **Mackey Arena, stops 7 and 8.** Images of the arena where I worked the broadcast.
- **Triple XXX, a stop the guide did not have.** A burger place on Salisbury Street in West Lafayette. The state's tourism office calls it the last "XXX Thirst Station" of the 100 root beer drive-ins built around the country in the 1920s, and notes that it is recognized as Indiana's oldest drive-in (Visit Indiana, 2015). A Purdue student writing for the county's visitor bureau says it has been there since 1929 (Purdue University Student Blogger, 2020).

The guide did not list Triple XXX because I asked it for Black history places, and this is a different kind of stop.

## What I'd do differently

I would ask for the guide two days earlier. Two of the indoor stops, the Black Cultural Center and the Archives reading room, are open only on the Friday, and the reading room needs an appointment. A guide written that morning leaves little time to book one.

## References

Borland, A., & Linebarger, E. (2025). *Green Book sites in Indiana, 1936-1967* [National Register of Historic Places multiple property documentation form]. Indiana Department of Natural Resources, Division of Historic Preservation and Archaeology. https://www.in.gov/dnr/historic-preservation/files/hp-Green-Book-Sites-in-Indiana.pdf

Green, V. H. (Ed.). (1938). *The Negro motorist Green book* [Digitized edition]. Internet Archive. https://archive.org/details/NegroMotoristGreenBook1938D.D.TeoliJr.A.C.

Green, V. H. (Ed.). (1940). *The Negro motorist Green book* [Digitized edition, page 12 read in the page image]. Internet Archive. https://archive.org/details/TheNegroMotoristGreenBook194026

Green, V. H. (Ed.). (1949). *The Negro motorist Green book* [Digitized edition from the collections of The Henry Ford, page 29 read in the page image]. Internet Archive. https://archive.org/details/history_green_book

Purdue University Press. (2021a, February 4). Excerpts of Black history at Purdue University: Part 1, Ever True. *Purdue Libraries and School of Information Studies News*. https://blogs.lib.purdue.edu/news/2021/02/04/excerpts-of-black-history-at-purdue-university-part-1-ever-true

Purdue University Press. (2021b, February 9). Excerpts of Black history at Purdue University: Part 2, Purdue at 150. *Purdue Libraries and School of Information Studies News*. https://blogs.lib.purdue.edu/news/2021/02/09/excerpts-of-black-history-at-purdue-university-part-2-purdue-at-150

Purdue University Student Blogger. (2020, October 16). *Triple XXX: An all American Purdue burger shop*. Visit Lafayette-West Lafayette. https://www.homeofpurdue.com/blog/stories/post/triple-xxx-an-all-american-purdue-burger-shop/ [Found with AI]

Visit Indiana. (2015, October 19). *Triple XXX Family Restaurant: West Lafayette*. https://visitindiana.in.gov/blog/post/triple-xxx-family-restaurant-west-lafayette/ [Found with AI]
