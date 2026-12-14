# Video Director

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

A Pollinations agent that turns a one-line prompt into a finished video. You
hand the film lab a prompt; the agent writes the shot-by-shot storyboard,
renders every scene (still frames, voiceover, optional video-model clips), and
assembles a single horizontal 720p film with fades — all locally, with
ffmpeg.

Built for [Pollinations](https://gen.pollinations.ai) quest #22497. One
repository, zero npm dependencies: Node 22's fetch plus the system `ffmpeg`
binary.

![The lab job page: prompt form, job steps, storyboard scenes and the finished print](screenshots/ui-done.png)

## How it works

1. **Storyboard** — `POST /v1/chat/completions` with `openai/gpt-5.4-nano`
   (`paid_only: false`) returns a strict-JSON shot list: title, logline, and
   per-scene image prompt, clip prompt and narration.
2. **Still frames** — `GET /image/{prompt}` with `flux` (free) renders one
   1280×720 frame per scene.
3. **Voiceover** — `GET /audio/{text}` with `openai/tts-1` (free) speaks each
   scene's narration.
4. **Clips** — two processes:
   - `kenburns` (default, free): each still is animated with a slow zoom
     (`zoompan`), stretched to its narration length.
   - `veo` (opt-in, paid): `GET /video/{prompt}` with
     `google/veo-3.1-fast` generates real clips with native audio.
     Requires a paid balance — one clip needs about $0.32 available.
5. **Assembly** — ffmpeg normalizes, stretches clips to their narration
   (`tpad`), concatenates, and fades in/out the print.

Every step is a named job line in the UI; the page polls `/api/state` so the
ticket fills in while the lab works.

## Run it

```bash
node serve.mjs            # → http://localhost:8787
```

Sign in inside the UI with the `<polli-connect>` widget (Connect, top right) —
every film bills the signed-in visitor's own Pollinations balance, and the key
never leaves the machine except to `gen.pollinations.ai`. The lab can also run
without sign-in on a server-side key (`POLLINATIONS_API_KEY` env, or
`~/.pollinations/credentials.json` from `polli auth login`).

From the terminal, without the UI:

```bash
node director.mjs make "a paper boat sailing through a neon-lit rainy city" \
  --scenes 3 --mode kenburns --out out/demo
```

Flags: `--scenes 1..6`, `--mode kenburns|veo`, `--no-narrate`, `--key sk_…`,
`--out dir`.

## Screens

| | |
|---|---|
| ![Idle lab ticket](screenshots/ui-idle.png) | ![Finished job with the storyboard and the print](screenshots/ui-done.png) |

A finished frame: ![Frame from the finished print](screenshots/film-frame.jpg)

## Design

The UI is a **film lab work order**: a numbered job ticket on colored stock,
where every pipeline step is a line that gets punched as the lab completes it,
and the finished video arrives with a "ready for pickup" stamp. See
[PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md).

## Stack

Vanilla HTML/CSS/JS + a dependency-free Node server (`node:http`, SSE-free
state polling). No framework, no build step. Models in use:
`openai/gpt-5.4-nano`, `flux`, `openai/tts-1` (`paid_only: false`), optional
`google/veo-3.1-fast` (paid).
