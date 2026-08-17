

## Docker build note
The build stage sets `PUPPETEER_SKIP_DOWNLOAD=true` before `npm ci`, so Puppeteer does not download Chromium during image build. This is intentional; the application does not need a browser binary merely to build the web app.
