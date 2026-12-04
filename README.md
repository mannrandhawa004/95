# Record Wall

Start the app with `npm install` and `npm run dev`.

## Search and Punjabi playlist

Connect YouTube, then submit a song or artist in **Search**. **Punjabi** is selected by default. Choose **All music** to search across languages or **Newest uploads** to sort by YouTube upload date. The Punjabi filter uses YouTube’s audio language and other video metadata. It can miss tracks with incomplete metadata. [YouTube Search API](https://developers.google.com/youtube/v3/docs/search/list)

In Punjabi mode, a broad query such as **new songs** uses your preferred artist from the Punjabi playlist. SMG searches use the uploads of [SMG Studios](https://www.youtube.com/@SMGTV), the [Baggh-e SMG Official Artist Channel](https://www.youtube.com/@BaggheSMG), and verified artist Topic channels. Other searches prioritize matches backed by YouTube content partners and filter clearly labeled fan edits unless you search for them. [YouTube video metadata](https://developers.google.com/youtube/data/reference/rest/v3/videos#contentDetails.licensedContent)

Open **Playlists → Punjabi** for recent Punjabi uploads from your selected artist, Punjabi likes, and Punjabi YouTube tracks played in Record Wall during the current page session. The artist starts at **SMG** and can be changed in the playlist. **Show on wall** opens a temporary view with a **Back to collection** button.

Search and Punjabi playlists use YouTube. Existing `apple-` track links still open the original catalog entries. Public videos added to local playlists are saved as video references in your browser. Connect YouTube to load their titles and artwork.

## Connect YouTube or YouTube Music

1. In [Google Cloud Console](https://console.cloud.google.com/), select a project and enable [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
2. Configure your app in Google Auth Platform and add the `https://www.googleapis.com/auth/youtube.readonly` scope under **Data Access**. If the OAuth app is in Testing, add your Google account as a test user.
3. Create an OAuth client of type **Web application** under [Clients](https://console.cloud.google.com/auth/clients). Add the exact Record Wall address as an **Authorized JavaScript origin**, for example `http://localhost:5173` for local development. For a hosted build, add its HTTPS origin. [Google's setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
4. Copy `.env.example` to `.env.local` and set `VITE_YOUTUBE_CLIENT_ID` to the Web client ID. Restart Vite. A hosted build needs the same environment variable at build time. The Web client ID is public. Keep the client secret out of the frontend.
5. Open **Playlists → YouTube → Connect YouTube** and choose the account you use for YouTube Music. **Your playlists** and **Liked music** load automatically. Open a playlist to see its tracks in order, play it, or show it on the wall.

The read-only connection survives a refresh in the same tab until the Google access token expires or you disconnect. The app displays playlists and tracks the YouTube Data API makes available to the connected channel. An unavailable video may need to be skipped or opened on YouTube.

**Your playlists** lists the playlists owned by the connected channel. Use **Open a playlist by link** for a playlist saved from someone else. That playlist stays listed until the page reloads or you disconnect. Check **Connected as** to verify the channel and use **Disconnect** to switch accounts. [YouTube playlist API](https://developers.google.com/youtube/data/reference/rest/v3/playlists/list#mine)

**Liked music** shows the available liked videos YouTube categorizes as music. **Recent here** and **Most played here** use YouTube playback starts since the page loaded or since the user connected, whichever came later. The YouTube Data API does not provide YouTube Music listening history or personal play counts. [YouTube likes API](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) · [YouTube watch history API limitation](https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/list#errors)
