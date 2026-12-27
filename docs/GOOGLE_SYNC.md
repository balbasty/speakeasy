# Google Drive sync

Sync is optional. Each learner's copy goes to a hidden folder in their own Google Drive. There is no server, and whoever publishes
the app sees nothing of it.

## Setting it up at Google

The app has its own Google Cloud project. The **client ID** is public by design and is in `src/config.ts`. Without a valid one, the
section does not appear. There is no **client secret** in this app: never copy, commit or send one.

1. **APIs & Services, Library:** enable the **Google Drive API**. Without it, the app says that Drive is not switched on.
2. **Google Auth Platform, Branding:** home page `https://speakeazy.pages.dev/`, privacy policy `https://speakeazy.pages.dev/privacy`,
   terms `https://speakeazy.pages.dev/terms`, authorised domain `speakeazy.pages.dev`. Give the addresses without `.html`: Cloudflare
   answers those with a redirect. A logo can start a brand review.
3. **Audience:** external, status **Testing**. Add each Google account that will sign in under **Test users**.
4. **Data access:** only `https://www.googleapis.com/auth/drive.appdata`.
5. **Clients**, type web application: origin `https://speakeazy.pages.dev` (no slash), redirect address `https://speakeazy.pages.dev/`
   (with the slash). `redirect_uri_mismatch` means that the address differs, often by a slash. To try sync elsewhere, add that address too.

In Testing, only test users can sign in, at most 100. Google warns that it has not verified the app, and ends a test user's consent after
seven days. **Publish app** lets anybody sign in. This scope is not a sensitive one, but Google can still ask to verify the domain and brand.

**The hidden folder.** Google says that only "your application" can open it, and not what counts as one: the client ID, or its Cloud
project. It is probably the project. So treat both as permanent. Before changing the client ID, sync every device, and check with one
of them that the old copy is still found. If it is not, nothing is lost: each device has its own progress, and the first one makes a new copy.
Removing the app in the Google account deletes the folder.

## What is synced

| In the copy | Only on the device |
| --- | --- |
| Practices, general practice, topic, notes and exam date for each exam, which exam is chosen, the numbers of the sound check, the dates of the last deletion and of the last “Forget my sounds” | Light or dark, text size, opening animation, date of the last saved file |
| Whatever else becomes part of the state (`src/app/lib/state.ts`) | Downloads, models and choices about them, marks of openings, the unreadable old data, everything of the trial pages, name and email address, older topics |

Recordings, transcripts and models are never part of the state. A type check in `src/app/sync/copy.ts` and tests keep it that way.
A new part of the state syncs by itself, but a test fails until it is added to the list there. Then also change the privacy pages.

## How it works

- **Signing in** is a full-page redirect to Google and back (`response_type=token`), without any Google script. The reply counts only in the
  tab that asked, once, within ten minutes, with the same random `state`. `src/app/boot.ts` takes it out of the address before the rest
  of the app runs. Only `public/look.js` and `src/app/early.js` come earlier: they compare the address with that of the home page and keep nothing. The token
  lives in memory for about an hour. There is no refresh token.
- **When.** After a tap. Then, while signed in, 3 seconds after a page is left, if something changed. Never during an exercise.
- **A sync** reads every copy, checks each as strictly as a loaded file, merges, compares the list again, and writes. Then it looks once
  more, and starts again if another device wrote meanwhile. If anything is wrong before the first write, it stops with nothing changed. A copy from a newer version of the app is left alone,
  also if only one field in it is unknown. Exams and parts that this app does not have are kept and written back whole.
- **Labels.** The copy carries random labels, so that a device knows whether it has synced with it before. A deletion counts only between
  devices with a common history. Without one, the two are combined.
- **Deleting.** A deletion, or a file loaded in place of everything, leaves a dated mark. It takes nothing out of Drive until the learner
  has agreed to that very deletion, and nothing from another device until its user agrees there. The copy then gets a new file, because
  Drive keeps earlier versions of a file for about 30 days.
- **An exam date** that was set on another device after the deletion stays, because nobody is asked about a date alone. It also stays for whoever answers “Delete it here too”: Drive may hold it already. The question says so.
- **Forget my sounds** leaves a dated mark too. It takes the numbers out of the copy and off every device that syncs, without a question.
- **Topics.** The newest counts. Each exam has its own. If two devices changed it without knowing of each other, the older one stays on its device, on the page
  “My topic”. None is ever pushed out: with twenty there, for all exams together, the sync stops and asks the learner to delete some. For this, the copy also holds
  short marks of the topics that it has had.
- **Accounts.** The app asks Drive for the name and email address, which this scope allows. If the account or the copy is not the one this
  device knows, it asks before it combines anything.
- **Clocks.** Progress dated more than a day ahead stops the sync. “Correct the dates” brings the dates back to today and keeps the progress.
- **Damaged copies** are set aside in the folder under another name when a new copy is made. “Delete everything” on all devices, or signing
  out everywhere, deletes them.

## Limits

- Google's advice now prefers a sign-in that needs a client secret, and so a server. If Google ends the kind used here, sync stops and
  the rest of the app goes on.
- The browser may keep the address of Google's reply in its own records, such as its history. The token in it opens only the hidden
  folder and lasts about an hour. On a shared computer, do not sign in, or use a private window.
- Drive cannot refuse a write made over another. If one device's write is covered just after it has looked again, “Last synced just now” is
  wrong there for a while. Its progress is still on that device and returns the next time it syncs.
- The copy is not encrypted, so Google can read it. There is no passphrase, unlike in *Life in the UK*.
- On an iPhone or iPad, removing the app from the Home Screen deletes its progress there. Sync first.

`npm run test:sync` tries all this against a made-up Google. Nothing there can show how the real one behaves.

Sources: [app data folder](https://developers.google.com/workspace/drive/api/guides/appdata),
[signing in without a server](https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow),
[testing and publishing](https://support.google.com/cloud/answer/15549945).
