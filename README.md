# Selah showcase

This Spanish-language site introduces Selah, a Christian social app in development. It runs directly from the repository root without a build step or runtime dependencies.

## Local preview

For a local preview with video seeking, run `ruby -run -e httpd . -b 127.0.0.1 -p 4174` from this folder with WEBrick installed. Open [the homepage](http://127.0.0.1:4174/) or [the video section](http://127.0.0.1:4174/#crecer).

For a quick layout check, `python3 -m http.server 4173 --bind 127.0.0.1` also serves [the homepage](http://127.0.0.1:4173/). This server may not support media byte ranges.

## Pages and interactions

- **Ver demo** on `index.html` plays a guided tour of devotions, reading plans and Bible trivia, then shows the home feed, chats and profile. The links in [Selah en video](index.html#crecer) play individual clips. Arrow keys, touch swipes and the on-screen controls change views. **Ampliar** opens the current video or screenshot in its own tab. Esc closes the tour. Without JavaScript, preview links open their media directly.
- A pause control stops the ambient effects. The operating system’s reduced-motion setting disables the effects and starts the tour in manual mode. All pages follow the system’s appearance. The star logo’s gold (`#D6BE80`) accents both themes. Dark mode pairs it with black and white. Light mode uses navy (`#13213A`) text for contrast. The app screenshots and Kevin Isaac’s portrait retain their original colors in both themes.
- The group chat is an illustrative conversation. The group specifications allow up to eight people per group and two groups per person. The site does not accept posts, prayer requests or memberships. It advertises no launch date or download.
- The [launch updates section](https://selahunidos.com/#novedades) is visible in Spanish and English. The mailing list is for adults 18 and older. Age confirmation and email consent are separate. While signups are paused, visitors see a short announcement and one link to privacy and unsubscribe help. The email fields stay hidden and the server rejects new signups. The separate [unsubscribe page](unsubscribe/index.html) accepts personalized links and asks for confirmation. Follow the [Selah Email upgrade and test guide](_email/README.md) for the daily expiration job and optional sender. The public deployment URL lives in `email-api.js`. Keep the Sheet ID and signing key in Script properties only.
- Sharing uses the canonical URL at [selahunidos.com](https://selahunidos.com/), with clipboard and plain-text fallbacks.
- `equipo.html` presents Kevin Isaac G.C. and Dulce Lluvia M.C. and includes the volunteer contact.
- `privacy/index.html` serves the Spanish privacy draft at `/privacy/`. See [the review notes](PRIVACY-REVIEW.md) for unresolved iOS implementation details and publication checks. The paused homepage and team page load Microsoft Clarity only with separate permission through the footer. The open subscription page disables recording even after an earlier opt-in. Visitors can withdraw that permission there.
- `404.html` provides a return link to the homepage on the custom domain and GitHub Pages project previews.

## Assets

The app screenshots, screen recordings, founder portrait and star mark come from the project. The mountain backdrop and three feature illustrations were generated for this site and compressed to WebP. The illustrated people are separate from the team profiles.

`assets/demo/` contains short, silent H.264 excerpts of the three screen recordings, WebP stills for each video, and the new chat and profile screenshots. The tour loads MP4 files only on playback. For production, serve them with the `video/mp4` content type and byte-range support.

Newsreader is used for headings and DM Sans for body text and controls. Both fonts and Hurricane are served from `assets/fonts/` with their SIL Open Font Licenses. The original SELAH wordmark uses Hurricane. The site makes no font requests to external services.
