# MusicSpace release checks

Use the `revamp` branch for the new app. The original project remains on `main`. This version starts with an empty PostgreSQL database. It does not import legacy passwords or spaces.

## Implementation decisions

- A room screen takes priority. If it drops out, the host decides whether remote listeners should carry on. Rejoining speakers wait for a fresh clock. A player setup failure preserves the song and gives the host a retry button.
- The landing screen doubles as a silent demo. The [demo stage](http://localhost:3000/demo) supports `?level=full`, `?level=light` and `?level=flat`. Add `&queue=30&guests=off` for a repeatable view. The [demo remote](http://localhost:3000/demo/remote) is independent. Use a real space for cross-device changes.
- The desktop cabinet uses WebGL. Phones use a lighter drawing with a rotating record label. Reduced motion and graphics failure both have dedicated fallbacks. Neither mode samples audio.
- The Express process owns presence and speaker selection. Run a single instance. PostgreSQL stores the last position and queue. Keep backups and test a restore before using a new database for live rooms.
- The server is the only place for API keys. A keyless development install accepts pasted links. Use a YouTube Data API key for song search, duration checks and live-stream detection.

## Before inviting people

1. Confirm permission to publish the original work before changing repository visibility or making the site public. Replace the operator placeholders in Terms and Privacy and review the published contact details.
2. Configure HTTPS for the web and API hosts on a shared domain. Set the origins, cookie domain, proxy settings and a unique session secret. Check that WebSocket upgrades reach the server. Confirm `GET /health` returns 200.
3. Configure SMTP, request a reset with a test account, open the link once and check that reusing it fails. Keep the development mailbox off the public network.
4. Check the project's actual search allowance in Google Cloud. Set room and user limits accordingly. Try pasting an eligible link after search reaches its limit.
5. Run the checks in the [README](../README.md#check-it) and build the release with the intended public settings. Leave the fake catalog and player disabled.

## In-room acceptance test

Use a laptop and three phones with ten videos you have permission to play. Include one person on a separate network.

- Time a QR join. Confirm a guest can add and vote without creating an account. Try voting on two phones at once. Check the screen reorders the queue without restarting the current song.
- Start the room speaker, then a remote listener. Check both stay within 1.5 seconds after a pause and resume. Skip a song and confirm exactly one song advances.
- Turn the room speaker's Wi-Fi off for about five seconds. Check that the music never stops, then repeat with its tab hidden.
- Disconnect the room speaker for more than ten seconds. Check the host warning, reconnect, then repeat and use **Carry on without the room**. Check the queue survives both cases.
- Hide the stage tab at a song boundary. Confirm it waits for visibility, then resumes. Test an unavailable video and a blocked player separately. A broken player must preserve the queue.
- Finish ten tracks, inspect the Played list, clear the room and confirm the same code can be used again.
