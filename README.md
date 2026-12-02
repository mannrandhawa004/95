# Record Wall

Start the app with `npm install` and `npm run dev`.

## Connect YouTube or YouTube Music

1. In [Google Cloud Console](https://console.cloud.google.com/), select a project and enable [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
2. Configure your app in Google Auth Platform and add the `https://www.googleapis.com/auth/youtube.readonly` scope under **Data Access**. If the OAuth app is in Testing, add your Google account as a test user.
3. Create an OAuth client of type **Web application** under [Clients](https://console.cloud.google.com/auth/clients). Add the exact Record Wall address as an **Authorized JavaScript origin**, for example `http://localhost:5173` for local development. For a hosted build, add its HTTPS origin. [Google's setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
4. Copy `.env.example` to `.env.local` and set `VITE_YOUTUBE_CLIENT_ID` to the Web client ID. Restart Vite. A hosted build needs the same environment variable at build time. The Web client ID is public. Keep the client secret out of the frontend.
5. Open **Playlists → YouTube → Connect YouTube**. Choose the account you use for YouTube Music. Open a listed playlist or paste a playlist URL to view its tracks in order, play it, or show it on the wall.

The connection is read-only and lasts for the current tab session. The app displays playlists and tracks the YouTube Data API makes available to the connected channel. An unavailable video may need to be skipped or opened on YouTube.

If the list differs from your YouTube Music library, check **Connected as** to verify the YouTube channel. Use **Disconnect** and reconnect if you selected another channel. The automatic list contains playlists owned by the connected channel. To open a playlist saved from someone else, copy its playlist link from YouTube Music and paste it into **Open playlist**. [YouTube playlist API](https://developers.google.com/youtube/data/reference/rest/v3/playlists/list#mine)
