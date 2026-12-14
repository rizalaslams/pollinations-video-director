# PRODUCT.md — Pollinations Video Director

## Product
A Pollinations agent that turns a one-line prompt into a finished video: the
LLM writes a shot-by-shot storyboard, Pollinations renders each scene (still
frames, optional video-model clips, voiceover), and ffmpeg assembles a single
horizontal 720p film with fades. Zero npm dependencies; Node 22 + system
ffmpeg.

## Users
- Primary: developers/hobbyists on the Pollinations platform who want a
  prompt-to-video pipeline they can run locally and read like a recipe.
  [inferred from quest #22497 brief: "builds agents and has made videos with
  code"]
- Secondary: reviewers of the Pollinations app catalog assessing whether the
  agent delivers a real finished video. [inferred from submission flow]

## Jobs
- Enter a prompt, watch the pipeline run (storyboard → stills → voiceover →
  assembly), and receive `final.mp4`.
- Inspect the storyboard (title, logline, per-scene prompts and narration).
- Choose the rendering mode: `kenburns` (free: animated stills + voiceover)
  or `veo` (paid video-model clips with native audio).
- Keep the account safe: free-tier models by default, paid video model is an
  explicit opt-in that surfaces balance errors plainly.

## Mechanism (meaningfully different)
The agent is the director, not the renderer: every artistic decision
(prompts, narration, pacing) is authored by the LLM as a structured
storyboard, then executed by a deterministic assembly line — so the run is
inspectable, reproducible per seed, and fails at a named step.

## Stack
Vanilla Node 22 (fetch + child_process ffmpeg), zero npm dependencies.
Local web UI served by `node serve.mjs` (node:http + SSE), driving the same
pipeline as the CLI. APIs: `/v1/chat/completions` (gpt-5.4-nano, free),
`/image/{prompt}` (flux, free), `/audio/{text}` (tts-1, free), `/video/{prompt}`
(veo-3.1-fast, paid, optional).

## Constraints
- Single-purpose tool: prompt in, `final.mp4` out. No timeline editing.
- Free-tier models are the default path; the paid video model must never be
  required to produce a video (Ken Burns fallback always works).
- Mobile-first web UI; WCAG AA; reduced-motion respected; no framework, no
  build step.
- Runs on localhost; the key never leaves the machine except to
  gen.pollinations.ai.

## Durable facts
- Built for Pollinations quest #22497 (repo created after the issue opened).
- veo-3.1-fast requires the paid balance ($0.32/clip observed 2026-12-14);
  account paid balance was $0.14 at build time, so the shipped demo uses the
  free Ken Burns path.
