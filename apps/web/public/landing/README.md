# Landing page files

`assets/` holds the logo and the integration marks. The public site itself is in
`modules/marketing/ui`: `components/home-landing.tsx` is the homepage,
`components/site/` its parts, and `styles/site.css` explains the look.

`clips/` holds the homepage tour's films (`components/site/clip.tsx`), named
`<clip>-<language>.mp4` with a `.jpg` first frame, and `-phone` for the upright
cut. They are recordings of the real dashboard and chat widget running on an
invented shop. Film them again when those screens change.

The docs use the same kind of films, one for each guide
(`components/docs/guides.ts`). `components/site/clip-times.ts` says when each
step of a film starts; it is written together with the films, so replace both.

`clips/voice-<language>.mp4` is a real call with the live voice AI, with its
sound. The words beside it in `components/site/voice.tsx` are what was said in
that film, and must change with it. Only the pauses were shortened.

`compare/` holds the before and after photographs (`components/site/compare.tsx`),
named `<side>-<language>.webp`, taken the same way at Monday 9:00. Rows were
given one height so the two sides line up.
