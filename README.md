# Fated Crossroads — „Bad Habbits“ Kampagnen-Wiki

Read-only wiki for our D&D campaign, published with GitHub Pages:
https://arianunibe.github.io/fated_crossroads/

## Layout

```
/                       The published website (GitHub Pages serves this root)
├── index.html          Start page: interactive network map (map.js + graph.json)
├── eintraege.html      List of all entries, one card per entry (phones land here)
├── style.css, search.js, search-index.json, map.js, graph.json
└── characters/ npcs/ places/ … timeline/   One HTML page per wiki entry

_source/                Working material (the leading "_" keeps it out of the website)
├── wiki/               Markdown version of the wiki = the source for the HTML pages
│   └── README.md       Conventions for entries (frontmatter, [[links]], aliases …)
├── session-logs/       Raw session notes, session-01.md … session-38.md
├── weltwissen.md       Background world knowledge
├── korrekturen.md      Inbox for corrections to existing entries
└── attachments/        Documents and images (Kampagnenbuch, Pamphlet, Hieroglyphen …)
```

## Workflow

1. Write new session notes into `_source/session-logs/session-NN.md`.
2. Update the Markdown entries in `_source/wiki/` (new entries, timeline page, links).
3. Regenerate the matching HTML pages, `index.html` and `search-index.json`.
