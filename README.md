# My Fitness

A private fitness app for iPhone and Apple Watch: sleep, heart, training, a weekly plan and an optional food log.

It's a plain web page. There is no server, account or tracking. Health data is read on the phone and kept in that browser only. The page's security policy blocks it from sending data anywhere.

- `health.js` reads the Health app's `export.zip`. `app.js` is everything on screen. `app.css` is the look.
- Test the reader: `node test.mjs`
- Try it locally: `python -m http.server`, then open http://localhost:8000
- To share it, put this folder on any static web host with HTTPS.

Needs iOS 16.4 or later. New watch data is added by exporting from the Health app again; web pages can't read Apple Health directly.

