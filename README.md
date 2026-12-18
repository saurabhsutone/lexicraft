# Lexicraft

**Lexicraft** is a chat-style grammar checker and English dictionary that runs **entirely in your browser**. It explains *why* each mistake is wrong and shows the meaning of the words involved. There's no AI and no server-side processing, and nothing you type is sent anywhere.

- **Engine:** [Harper](https://github.com/automattic/harper) (`harper.js` 3.2.0, Apache-2.0). It is a rule-based English grammar and spelling checker written in Rust and compiled to WebAssembly. It runs inside the browser tab.
- **Explanations:** each error says *why* it is wrong grammatically. The app combines Harper's message and rule description with hand-written grammar explanations (`src/explanations.js`).
- **Dictionary:** an offline English dictionary built from **WordNet 3.1** (Princeton University; npm `wordnet-db` 3.1.14), with about 147,000 words, definitions, examples and synonyms. It is supplemented by a hand-written glossary of grammar words (their/there/they're, a/an, has/have, don't/doesn't, …) that WordNet does not cover.
- **No AI / LLM.** No cloud API, no telemetry, no CDN. After `npm install` it needs no internet.
- **Server:** Vite 8.4.4 (MIT), bound to `127.0.0.1` only.

## Requirements

- Node.js 18 or newer (tested with **v26.13.1**, npm **11.20.0**). Java is not needed.

## Install & run (PowerShell)

```powershell
cd <path-to>\lexicraft
npm install
npm run dev
```

Open **http://127.0.0.1:5173** (also reachable as http://localhost:5173).

`npm install` is the only step that uses the internet. After that, everything runs offline.
`npm install` also builds the dictionary (`scripts/build-dictionary.js` converts WordNet into `public/dict/*.json`, about 25 MB, in a few seconds). `npm run dev` and `npm run build` rebuild it if it is missing. To force a rebuild:

```powershell
npm run build:dict
```

> If PowerShell says *"running scripts is disabled on this system"*, call `npm.cmd` instead of `npm`
> (e.g. `npm.cmd run dev`). The commands are otherwise identical in **CMD**.

### Production build (optional)

```powershell
npm run build      # writes static files to .\dist
npm run preview    # serves .\dist on http://127.0.0.1:4173
```

## Host on Cloudflare Workers (optional)

The app is a static site, so it is deployed as **Workers static assets** (`wrangler.jsonc` points at `./dist`, with no Worker script). Grammar checking and dictionary lookups still run **in each visitor's browser**: the text people type is never sent to Cloudflare. The hosted copy does need internet to load the page, unlike the local one.

Limits that matter here (Cloudflare docs, checked 2026-12-18): 25 MiB per file on Free and Paid plans (the Harper WASM is ~19.7 MiB), and 20,000 files on Free (this build has 34).

1. Test locally on Cloudflare's runtime (no account needed). Then open http://127.0.0.1:8787:

   ```powershell
   npm run cf:dev
   ```

2. Log in once. This opens your browser to authorize Wrangler with your Cloudflare account:

   ```powershell
   npx wrangler login
   ```

3. Build and deploy:

   ```powershell
   npm run deploy
   ```

   Wrangler prints the live URL, normally `https://lexicraft.<your-subdomain>.workers.dev`. Change `"name"` in `wrangler.jsonc` to use a different Worker name. You can add a custom domain in the Cloudflare dashboard under *Workers & Pages → lexicraft → Settings → Domains & Routes*.

Notes:
- Wrangler sends anonymous usage metrics to Cloudflare by default. This is about the CLI, not the app. Turn it off for the current PowerShell session with `$env:WRANGLER_SEND_METRICS='false'`, or permanently with `npx wrangler telemetry disable`.
- npm 11 may warn that it skipped `workerd`'s install script. `npm run cf:dev` and the deploy dry run worked here without approving it. If `wrangler dev` fails to start on your machine, run `npm install-scripts approve workerd`, then `npm install`.
- To check what would be uploaded without deploying: `npx wrangler deploy --dry-run`.

**Verified here:** `wrangler deploy --dry-run` reads the 34 files in `dist` and needs no Worker script. On `wrangler dev` (Cloudflare's local runtime), `.wasm` is served as `application/wasm` and the dictionary as `application/json`, missing paths return 404, and the app checked text with explanations and dictionary meanings, with all requests to the Worker only.
**Not verified:** an actual deploy to your Cloudflare account. That needs your login.

## Host on GitHub Pages (optional)

Yes, it works on GitHub Pages. The build uses relative paths (`base: './'` in `vite.config.js`), so it runs at `https://<user>.github.io/<repo>/` whatever the repository is called. A workflow is included that builds the site (including the dictionary) on GitHub and publishes it, so you don't commit `dist/` or the 25 MB of dictionary files.

1. Put the project in a Git repository and push it to a new GitHub repository. `node_modules/`, `dist/` and `public/dict/` are git-ignored, so no file is anywhere near GitHub's 50 MiB warning or 100 MiB limit:

   ```powershell
   git init -b main
   git add .
   git commit -m "Offline grammar checker"
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```

2. On GitHub, go to the repository's **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The workflow `.github/workflows/deploy-pages.yml` runs on every push to `main`, or manually from the **Actions** tab. When it finishes, the site is at `https://<user>.github.io/<repo>/`.

Notes:
- **Public site.** A Pages site is public on the internet, even if the repository is private (and private-repo Pages depends on your GitHub plan; whether the Free plan includes it was not verified here). Visitors' text still never leaves their browser.
- **Limits** (GitHub docs, checked 2026-12-18): the published site must be ≤ 1 GB (this one is ~45 MB). There is a soft limit of 100 GB/month of bandwidth. Deployments time out after 10 minutes.
- **`.nojekyll`** is included in `public/`. If you ever publish `dist/` from a branch instead of using the workflow, it stops Jekyll from dropping `dict/_.json` (files starting with `_`).
- **`.wasm` content type:** GitHub's docs don't say which one Pages uses. It doesn't matter: if the server doesn't send `application/wasm`, harper.js falls back to a slightly slower loader (checked in its source), so the app still works.
- **Action versions** in the workflow: `checkout@v7` and `setup-node@v7` (from their READMEs); `configure-pages@v5`, `upload-pages-artifact@v4` and `deploy-pages@v4` (from GitHub's custom-workflow docs). The upload-pages-artifact README still shows `@v3`. If the workflow reports an unknown version, change that line to `@v3`.

**Verified here:** the build served under a sub-path (`http://127.0.0.1:4174/<repo>/` via `vite preview --base`) loaded the WASM and dictionary from that path and checked text correctly, with no console errors. **Not verified:** running the workflow on GitHub, which needs your repository.

## How to use

1. Type or paste text and press **Check** or **Ctrl+Enter**.
2. Your message appears, followed by:
   - **Your text**: each problem underlined in red and numbered.
   - **Issue list**: the category, Harper's message, and one button per suggestion plus **Ignore**. The first suggestion is applied by default. Click another suggestion to use it instead, or click Ignore.
   - **Why is this wrong?** The grammar rule in plain English, applied to your sentence. For example: *"Here the subject 'I' is first person singular, so 'has' must be 'have'"*, or *"'example' starts with a vowel sound, so it needs 'an'"*. It also shows the Harper rule name and its description.
   - **Dictionary: "X" vs "Y"**: the meaning of the flagged word next to the suggested word, so you can see why one fits and the other doesn't (e.g. *their* = belonging to them, *they're* = they are).
   - **Corrected**: the result, with changes highlighted in green.
   - **Copy corrected text** and **Edit & re-check** (loads the corrected text back into the input).
3. Fixing one error can reveal another one. For example, `dont` → `don't` then shows that it should be `doesn't`. The app re-checks the corrected text automatically and tells you if a second pass finds more.
4. **Dictionary:** click **any word** in the chat, or open **Dictionary** in the header and type a word. It shows the part of speech, definitions, examples and clickable synonyms. Inflected forms are traced to their base word (apples → apple, went → go, running → run). Press **Esc** to close.
5. **Clear** deletes the conversation. History is kept in the browser's `localStorage` and survives page reloads.

## Project structure

```
lexicraft/
├─ .github/workflows/deploy-pages.yml  # GitHub Pages: build + publish on push to main
├─ public/.nojekyll      # keeps GitHub Pages from running Jekyll on the build
├─ index.html            # page shell + Content-Security-Policy (blocks non-local requests)
├─ package.json          # harper.js; dev: vite, wordnet-db, wrangler
├─ wrangler.jsonc        # Cloudflare Workers static-assets config (serves ./dist)
├─ vite.config.js        # host 127.0.0.1, ports 5173 / 4173, strictPort
├─ scripts/
│  └─ build-dictionary.js  # WordNet 3.1 → public/dict/<letter>.json (runs on npm install)
├─ public/dict/          # generated dictionary files (git-ignored)
├─ src/
│  ├─ checker.js         # Harper wrapper: lint → plain issues (with rule names); apply chosen fixes
│  ├─ explanations.js    # "Why is this wrong?" grammar explanations per rule / error type
│  ├─ dictionary.js      # offline lookup: glossary + WordNet, base-form detection
│  ├─ glossary.js        # hand-written entries for grammar words and irregular verbs
│  ├─ main.js            # chat UI, accept/ignore, copy, clear, dictionary panel, localStorage
│  └─ style.css          # light/dark styles, system fonts only
└─ README.md
```

## Offline & privacy guarantees (and how they were checked)

| Measure | How |
|---|---|
| Server binds to loopback only | `vite.config.js` sets `host: '127.0.0.1'`. Verified with `Get-NetTCPConnection -LocalPort 5173 -State Listen`, which shows `LocalAddress 127.0.0.1`. |
| No CDN / external assets | The WASM file, JS and CSS are served from `node_modules` (dev) or `dist/assets` (build). The page uses system fonts only. |
| External requests are blocked even if code tried | `index.html` sets a CSP: `default-src 'self'`, `connect-src 'self' ws://127.0.0.1:5173`. A test `fetch('https://example.invalid/')` from the page was refused with a CSP violation. |
| Network log | In the browser's network log, every request in dev (11 page loads) and in the production build went to `127.0.0.1`. That includes the dictionary files (`/dict/a.json` …), which load from the local server only when a word starting with that letter is looked up. |
| Bundle scan | The only `https://` strings in `dist/` are inside documentation comments of a bundled helper library (`p-memoize`), not code that runs. |

### Check it yourself in DevTools

1. Open http://127.0.0.1:5173 in Chrome or Edge and press **F12** → **Network** tab.
2. Tick **Disable cache**, then reload (**Ctrl+R**).
3. Check some text. Every row in the *Domain* column (right-click the column headers to show it) should be `127.0.0.1:5173`.
4. Simulate no internet: in the Network tab change the throttling dropdown from *No throttling* to **Offline**. Note that this also blocks localhost, so **load the page first, then switch to Offline** and keep checking text. Checking still works, because everything is already in the tab's memory.

### Real network disconnect

Turn off Wi-Fi / unplug the cable (or use Airplane mode), then:

```powershell
npm run dev
```

and use http://127.0.0.1:5173 as normal. Loopback traffic doesn't use your network adapter.

To disable adapters from an **Administrator** PowerShell instead (re-enable afterwards):

```powershell
Get-NetAdapter | Where-Object Status -eq 'Up' | Disable-NetAdapter -Confirm:$false
```

```powershell
Get-NetAdapter | Enable-NetAdapter -Confirm:$false
```

## Test results (actually run, 2026-12-18, Harper 3.2.0)

Each sentence was typed into the UI in a Chromium-based browser, using both the dev server and the production build. Both gave the same output.

| Input | App output (default fixes) | Expected | Result |
|---|---|---|---|
| She dont like apples. | She don't like apples. (+ "second pass finds 1 more issue") → re-check gives **She doesn't like apples.** | She doesn't like apples. | **Partial.** Pass 1 treats `dont` as a spelling error only. The agreement error (`don't` → `doesn't`) is found on the second pass. |
| I has went to the market yesterday. | **I have gone to the market yesterday.** | I went to the market yesterday. | **Partial.** Both `has`→`have` (agreement) and `went`→`gone` (participle) were flagged, but the result is still wrong: "have gone … yesterday" mixes the present perfect with a past time marker. Harper did not flag this, even on re-check. |
| Their going to there house. | **They're going to their house.** | They're going to their house. | **Caught.** Both errors fixed. |
| This is a example sentence. | **This is an example sentence.** | This is an example sentence. | **Caught.** |
| She doesnt like apples. He go to school every day. *(extra)* | She doesn't like apples. He goes to school every day. | same | **Caught.** |

**Explanations and dictionary (tested on the samples above plus "Its a nice day and i could of come."):** every flagged issue showed a "Why is this wrong?" explanation and the Harper rule. Every issue with a word swap showed a meaning comparison: dont/don't, has/have, went/gone, Their/They're, there/their, a/an, Its/It's, of/have. ("i" → "I" correctly shows no comparison.) Dictionary panel lookups tested: *apples* (→ apple), *their* (glossary), *running* (WordNet entry + "may also be the -ing form of run"), *happiness*, and the nonsense word *xyzzyq* ("not in the offline dictionary"). Clicking a word in the chat opened its entry.

UI checks that were run: Check button, Ctrl+Enter, Ignore (corrected text and saved state update), choosing an alternative suggestion, Edit & re-check, history kept after a page reload, and Clear (empties the view and `localStorage`).
Copy: the button reported success ("Copied ✓"). Reading the clipboard back was blocked by the browser, so **the copied content itself was not checked automatically**.

## Known limitations (rule-based vs. AI)

- **Context and meaning:** It can't tell that a sentence is grammatical but wrong for the situation, as in the tense/time-word clash in "have gone … yesterday". The app's explanation adds a hand-written hint for this case, but it does not change the correction.
- **Not caught at all in testing:** "Your welcome." (should be "You're") and "I seen it." (should be "I have seen" / "I saw").
- **Explanations** are detailed for the most common rules (agreement, past participle, a/an, spelling, homophones such as their/there/they're, its/it's, your/you're, could of, repeated words, capital I). Harper's other ~960 rules get Harper's own message, its rule description, and a general explanation for the error category.
- **Dictionary:** WordNet covers nouns, verbs, adjectives and adverbs only. Grammar words (pronouns, articles, auxiliaries, contractions) come from a small hand-written glossary (~80 entries), so some function words have no entry. Base-form detection is rule-based: irregular forms beyond the ~60 listed may not map to their base word, and a "may also be the … form of" hint can occasionally be wrong (e.g. "news" → "new"). Definitions are not pronunciations, and there is no etymology or thesaurus beyond WordNet synonyms.
- **One pass at a time:** Fixes that depend on other fixes need a second check. The app tells you when a second pass finds more.
- **Rewrites:** It suggests word-level replacements, not rephrased sentences. It won't restructure awkward or run-on sentences, improve flow, or adjust tone.
- **Coverage:** It only catches patterns it has rules for. Uncommon constructions, many preposition errors, missing articles in complex noun phrases, and long-distance subject–verb agreement are often missed.
- **Spelling suggestions** come from a dictionary and edit distance, so the right word may not be first, and names or jargon may be flagged. Use **Ignore** for those.
- **English only.** The default dialect is American English (Harper also supports British, Australian, Canadian and Indian English, but this app doesn't expose a switch).
- `npm install` downloads ~91 MB for harper.js (it ships several WASM builds) and ~35 MB for WordNet. The production build contains a ~20 MB WASM file (~8.5 MB gzipped), which loads in about 1 second on startup, and ~25 MB of dictionary files. Only the letters you look up are loaded (largest file `s.json` is ~3 MB).

## Licenses

- harper.js: Apache-2.0
- Vite: MIT
- Wrangler (dev tool only): MIT OR Apache-2.0
- wordnet-db (packaging): MIT. **WordNet 3.1 data**: WordNet License, © Princeton University. It is free to use, copy and distribute with the copyright notice (see `node_modules/wordnet-db/LICENSE`).
- This project: no license chosen (private use).
