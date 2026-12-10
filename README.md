# No AI Search

A Browser extension for Chrome, Edge, Firefox and Safari that adds ` -ai` to searches on Google, Bing and DuckDuckGo, so `my amazing search query` becomes `my amazing search query -ai`. On Brave Search it adds `summary=0` to the search address instead, which turns off Brave's AI summary. It also hides the "AI Mode" button on the Google home page, and the Gemini buttons in Gmail, Docs, Sheets, Slides, Drive, Calendar, Meet, Chat and Keep.

## About the extension
### What does it do
When you search something on Google, Bing or DuckDuckGo an AI generated answer is often displayed that should resolve your search query. More often than not this is:  
* Unwanted
* Inaccurate
* Forces you to scroll to get to the webpages you are looking for
* Increases loadtime of the page itself.

This small extension tries to fix this by adding a **-ai** at the end of your query which, as of date, filters out all the ai replies generated from your query giving you an often faster and always cleaner overview of the page.  

**Brave Search** (`search.brave.com`) is handled differently: every search gets `summary=0` in its address, which tells Brave not to show its AI summary. The query itself is not changed, so this also applies to searches about AI. The Show/Hide button and `+ai` work the same way as on the other engines.

### What does it leave alone
- **Queries that already mention AI as a word.** That includes `what is ai`, `AI news` and anything that already has `-ai`. Adding `-ai` would hide the very results you're looking for. Words that only contain the letters (`openai`, `thai`, `said`) and French `j'ai` still get `-ai` added. The Italian word "ai" (`vicino ainavigli`) can't be told apart from AI, so those searches are left alone.
- **DuckDuckGo shortcuts.** `!bangs` (`!w cats`) and `\` searches send the query on to another site, so they're not changed.
- **Empty or blank searches**, and any page that isn't a search results page.

### How can I turn it off
Having this extension on by default will **always** add the **-ai** to the end of the query but sometimes you actually want to see the results. You can disable the extension for a query, for a while or completely remove it in the following ways:
- **After searching:** use the small button in the bottom-right corner of the results page. When you click on **AI hidden · Show** this re-runs the search without `-ai`.  Click on it when it says **AI shown · Hide** puts it back. The ✕ hides the button on that page.
- **For a while:** click the extension's toolbar icon and untick the switch. The icon shows `off` while it's off. In Chrome, the icon is under the puzzle-piece menu;
  pin it to keep it visible. In Safari on the Mac, if the icon isn't in the toolbar, right-click
  the toolbar → **Customize Toolbar** and drag **No AI Search** in. On iPhone, tap the
  extensions button in the address bar (the puzzle piece, or **aA** on older iOS) →
  **No AI Search**.
- **Completely:** You can fully remove the extension by going in the browsers to the following pages: Chrome → `chrome://extensions`, Edge → `edge://extensions`, Firefox → `about:addons`. Safari is slightly different: **Settings → Extensions** (Mac) or  **Settings → Apps → Safari → Extensions** (iPhone).

### Downsides / Catches
- **-ai** Is an exclusion operator, so the search engines also drop every page containing the word "ai". For most queries that hardly matters, but anything touching AI, or pages that merely mention it, gets filtered out of your results. This is ofcourse unless you have ai explicitly in the query, then the **-ai** will not be added.
- It's a side effect of the search engines, not a feature. The search engines could change this at any time.

## How to install
You can download the latest release from the [releases page](https://github.com/PhilippeCreytens/no-ai-search/releases/latest) or you can build the extension yourself, which is explained [here](#building).

Once that is done, unzip `No-AI-Search-Installer-<version>.zip`. This contains an `Install on Mac.command` for Mac users and an `Install on Windows.cmd` for Windows users. Run the installer for the computer's system. This will find Chrome, Edge and Firefox and ask which one to install in. Browsers never let a script install an extension entirely by itself, so each one needs one confirmation:
- **Chrome / Edge:** the installer copies the extension to a fixed folder (`~/Library/Application Support/No AI Search/extension` on Mac, `%LOCALAPPDATA%\No AI Search\extension` on Windows), puts the path on the clipboard and opens the browser. You type `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and paste the path. Browsers ignore these addresses when a script passes them in, so the typing step can't be skipped.
- **Firefox:** Firefox asks "Add No AI Search?" and you click **Add**.

To update, run the newer installer. In Chrome and Edge, then click the extension's reload icon. `installer/READ ME FIRST.txt` is the end-user version of these instructions, including the macOS and Windows "unverified file" prompts.

### IMPORTANT FOR WINDOWS USERS
It is possible the Smart App Control will block the execution of the cmd. If you encounter this issue and want to install the extension you just built on
* **Firefox**: You can drag and drop the `*.xpi` file in the browser to install or navigate in firefox to the extensions -> settings -> Install Add-on from file and select the `*.xpi` file.
* **Chrome / Edge:**: Navigate to `chrome://extensions/`  (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and navigate to the `dist/extension` folder and select this one.

### Safari (Mac and iPhone)
The Xcode project in `safari/No AI Search/` has a Mac app and an iPhone app. Each one carries the extension, and both use the files in `extension/` directly. All targets are need to be signed with your developer team, so Safari keeps the extension enabled across restarts. "Allow unsigned extensions" isn't needed.

#### Mac
1. Run `safari/install-mac.sh`. It builds the signed app, installs it in `/Applications`, and opens it.
2. In **Safari → Settings → Extensions**, turn on **No AI Search** and allow it on the search sites.

Run the script again after changing the extension files. Use the script rather than Xcode's Run button for the Mac. Each Xcode build registers another copy the app, and Safari lists every registered copy, so you'd see the extension several times. The script unregisters every copy except the one in `/Applications`. It deletes no files. If you've built from Xcode anyway, just run the script again.

#### iPhone
1. Connect the iPhone and unlock it. Trust the Mac if asked.
2. On the iPhone, turn on **Settings → Privacy & Security → Developer Mode**. The phone restarts.
3. In Xcode, open `safari/No AI Search/No AI Search.xcodeproj`. Pick the **No AI Search (iOS)**
   scheme and your iPhone as the destination, then press **Run** (⌘R).
4. On the iPhone, go to **Settings → Apps → Safari → Extensions → No AI Search** and turn it on.
   Set its website access to allow Google, Bing, DuckDuckGo and Brave Search, plus Gmail and the other Google Workspace apps if you want their Gemini buttons hidden (or all websites).
5. The on/off switch is in Safari's extensions menu (the puzzle icon in the address bar).

The install lasts as long as the developer team's provisioning profile, which is about a year. After that, run it from Xcode again.

### Other browsers and devices
On a browser without the extension, set its search engine to `https://www.google.com/search?q=%s+-ai`. This always adds `-ai`, including to searches about AI.

## Technical
### How does it work
- **Chrome, Edge and Firefox** (and Brave, Arc): They use `declarativeNetRequest` rules (`rules.json`) which rewrite the URL before the request is sent. Nothing flashes and the search engine never receives the query without `-ai`. The content script also runs as a backup and adds the Show/Hide button.
- **Safari**: Safari's support for these rules is more limited, so a content script (`content.js` + `noai.js`) redirects as soon as the results page starts loading. This means you may see a very brief reload.

Supported search pages: `www.google.com` plus the `.be .nl .fr .de .lu .co.uk .ie .es .it .ch .at .ca .com.au` sites, `www.bing.com/search`, `duckduckgo.com/?q=`, and `search.brave.com/search` (`summary=0`, rules 9–11 in `rules.json`; it shares only the `withai=1` and `+ai` rules with the other engines). To add another Google country site, add it to `host_permissions` and both `content_scripts` entries in `manifest.json`, `GOOGLE_HOSTS` in `noai.js`, and in `rules.json` to every `requestDomains` list and the Google redirect rule (id 4). The tests check that all of them agree. For Safari, the Xcode project lists the extension's files one by one, so a new file in `extension/` also has to be added there.

### Building
```
./build.sh
```
When you run the shell script it builds the tests and writes the extensions to `dist/`:

| File | What it's for |
|---|---|
| `No-AI-Search-Installer-<version>.zip` | **An installer.** The extension plus `Install on Mac.command`, `Install on Windows.cmd` and `READ ME FIRST.txt`. |
| `no-ai-search-<version>-chromium.zip` | Upload to the Chrome Web Store or Microsoft Edge Add-ons. |
| `no-ai-search-<version>-firefox.zip` | Firefox build (unsigned), checked with Mozilla's validator during the build. |
| `no-ai-search-<version>.xpi` | Firefox build signed by Mozilla. Please put the file here if you want to create an isntaller that includes the xpi file. |

#### IMPORTANT
Bump `"version"` in `extension/manifest.json` for every release.

### Firefox signing
Firefox only installs extensions signed by Mozilla, even ones that never appear in  its store. Signing is free, and **unlisted** signing doesn't publish anything:
1. Create an account at [addons.mozilla.org](https://addons.mozilla.org) and click on `submit a New Add-on`.
2. It will now ask you *How to Distribute this Version* so select the option `On your own`. 
3. Upload the `no-ai-search-<version>-firefox.zip`

Mozilla signs each version once, usually within minutes. You can download the `*.xpi` file by navigating to the Add-on and going to `Manage Status & Versions`, then navigate to the version. There you are able to see and download the signed `*.xpi` file to use.

### Tests
```
node test/test.js
```
Runs a list of URLs through both the Chrome rules and the Safari content-script logic and checks that the two agree. It also checks that a rewritten URL is never rewritten a second time, and that the Google site lists match. The rules also have to fit Chrome's regex limits (RE2, 2 KB per rule). Chrome reports a rule that is too large as an error on `chrome://extensions` when you load the extension.