# 20-20-20 Eye Break

A small timer that reminds you to follow the **20-20-20 rule**: every 20 minutes, look at something 20 feet (about 6 m) away for 20 seconds.

<p>
  <img src="screenshots/main-window.png" alt="Main timer window" width="320">
  <img src="screenshots/break-window.png" alt="Eye break reminder" width="320">
</p>

It comes in three forms. Pick whichever suits you.

## Desktop app (Windows)

1. Go to the [Releases](../../releases) page and download `20-20-20-Eye-Break-Windows.zip`.
2. Extract the zip, then double-click `20-20-20 Eye Break.exe`.
3. If Windows shows "Windows protected your PC", click **More info**, then **Run anyway**. The app is not code-signed.

The app keeps running in the system tray when you close its window. Right-click the tray icon to pause or quit.

### Run from source (any OS)

You need [Node.js](https://nodejs.org). Then:

```
cd desktop
npm install
npm start
```

The Windows release is Electron's prebuilt Windows runtime with the files from `desktop/` placed in `resources/app`.

## Browser extension (Chrome, Edge, Brave)

1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.

## Web version

Open `docs/index.html` in a browser, or use the GitHub Pages link if this repository has one. The tab must stay open for the timer to run.

> This is a break reminder, not medical advice.

## License

MIT. See [LICENSE](LICENSE).
