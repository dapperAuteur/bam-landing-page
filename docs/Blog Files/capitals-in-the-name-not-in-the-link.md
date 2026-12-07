<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Capitals Are Free in My Domain Name. In the Path, They Break the Link.
Slug:    capitals-in-the-name-not-in-the-link
Excerpt: I write my site as BrandAnthonyMcDonald.com in prose and keep it lowercase inside
         links. I asked for that styling in April and again in December before it became a
         written rule. The internet standards explain why the capitals cost nothing in the
         name, and a two-line test shows where they do.
Tags:    Writing, Style Guides, Web, DNS, AI Agents
-->

# Capitals Are Free in My Domain Name. In the Path, They Break the Link.

When I name this site in a sentence, I write BrandAnthonyMcDonald.com. Inside a link, it stays lowercase. That is a house rule now. It took three tries to get there.

## Fixed three times

**April 2026.** In a list of copy bugs for witus.online, my parent brand site, I wrote one line: "brandanthonymcdonald.com should be stylized as BrandAnthonyMcDonald.com throughout site." The fix landed on April 17. The visible text on the bio page became BrandAnthonyMcDonald.com, and the commit spelled out the other half: link targets and email addresses stayed lowercase.

**June 3.** A commit on this site corrected the name on a project card, from the lowercase form to the styled one, in the same change that fixed two other card names.

**December 4.** I was editing a document about my own work, and the lowercase form was still there. I said it again: "brandanthonymcdonald.com is stylized BrandAnthonyMcDonald.com." This time it went into the one file every claim about me comes from, as a rule, and into the notes my assistant reads when it starts work in my main workspace repository: in prose, the styled form; inside URLs, lowercase. It is not yet in the shared rules every repository carries.

The first two fixes were correct. They were also local. Each fixed the page in front of it and taught nothing to the next document. A preference I state once to one session is a fix. A preference written where every session reads it is a rule.

## Why the capitals cost nothing

Domain names do not care about case. The standard that clarifies this for the Domain Name System puts it in its first sentence: "Domain Name System (DNS) names are 'case insensitive'" (Eastlake, 2006, Abstract). The standard for web addresses agrees: "the scheme and host are case-insensitive and therefore should be normalized to lowercase" (Berners-Lee et al., 2005, Section 6.2.2.1).

So the capitals change nothing about where a reader ends up. They only change what a reader sees. "brandanthonymcdonald" is twenty letters with no breaks. "BrandAnthonyMcDonald" is three words you can read at a glance, and the capital D in McDonald is how the name is actually spelled.

## Why links stay lowercase

The same web-address standard goes on: "The other generic syntax components are assumed to be case-sensitive unless specifically defined otherwise by the scheme" (Berners-Lee et al., 2005, Section 6.2.2.1). The host ignores case. The path after it may not.

I tested this on December 7 against the live site:

- `https://www.BrandAnthonyMcDonald.com/blog` returned 200, the blog.
- `https://www.brandanthonymcdonald.com/Blog` returned 404, not found.
- A live post's address with its slug in title case returned 404. The same address in lowercase returned 200.

The capitals in the name are free. One capital in the path breaks the link. Lowercase everywhere inside a URL is the one rule that is always safe, and it matches what the standard says to normalize to. So the styled form lives in sentences, and the lowercase form lives in links and email addresses.

## The rule sits next to its cousins

My shared design standard already says to keep brand capitals: WitUS, RideWitUS, CentenarianOS, FlashLearnAI. A product name with internal capitals is a name a reader can parse. My domain name is the same kind of name, and it took longer to get the same treatment only because it looks like an address.

Nothing checks it yet, and it is not yet in the shared rules. The blog's draft checker looks for dashes and stock phrases, not for a lowercase site name in prose. For now the rule lives in that record file and in my assistant's notes for one repository, so a session that starts in the repository behind this blog does not see it. That is the next step: put the rule in the shared block every repository carries, beside the brand capitals. After that, if it slips again, a check that flags the lowercase name anywhere outside a link.

## If you run a site with a run-together name

- **Style it in prose.** Capitals in a domain name are free, and they make a long name readable.
- **Keep links lowercase.** The host ignores case, but the path may not, and one wrong capital is a 404.
- **Test it, don't assume it.** Request the styled host and a capitalized path against your own site. It takes a minute.
- **Write the preference down where every session reads it.** Fixing it on one page teaches nothing to the next.

## References

Berners-Lee, T., Fielding, R., & Masinter, L. (2005). *Uniform resource identifier (URI): Generic syntax* (RFC 3986). Internet Engineering Task Force. https://doi.org/10.17487/RFC3986

Eastlake, D., 3rd. (2006). *Domain Name System (DNS) case insensitivity clarification* (RFC 4343). Internet Engineering Task Force. https://doi.org/10.17487/RFC4343
