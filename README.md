# Phasing

[Open Phasing](https://muk-labs.github.io/Phasing/) · [📝 ToDo](https://trello.com/c/Y6MRWt8s/87-phasing)

Two reel-to-reel machines play the same loop. Tape A runs at a fixed speed. Change Tape B’s speed to hear the parts drift apart and form new rhythms.

## Try it in class

1. Press **Play**. At the default 1.010× speed, Tape B gains 10 milliseconds every second. Watch the orange and blue markers and listen for the notes separating.
2. After about 20 seconds, click Tape B’s speed number. The parts now have the same tempo, one note apart. Mute either machine, then bring it back in.
3. Press **Re-sync** to start both tapes together. Try a slower speed on B. The phase offset shows the shortest signed distance around the loop, positive when B leads.
4. Choose **Piano pattern (MIDI)** to repeat the experiment without changing pitch. The audio version changes speed and pitch together like tape.

Space plays or pauses. R re-syncs. Use the slider or its − and + buttons to adjust speed in steps of 0.001×.

## Make a loop

- **Record** captures up to a minute from the microphone. Choose **Stop & use** when you finish. **Import** opens a browser-supported audio file up to two minutes and 40 MB.
- **Piano / MIDI** lets you play on screen or with the letter keys shown. Press **Start recording** and play. The first note starts the clock. Stop where you want the loop to repeat.
- Drag across the waveform or note display to choose a section. Adjust either handle or type the start and end in seconds. With a handle focused, arrow keys move one millisecond and Shift plus an arrow moves ten. The bracket button restores the whole take.
- Use the source menu to return to earlier takes. Recordings, files and notes stay in memory in this tab. Reloading clears them.

## External MIDI

In **Piano / MIDI**, choose **Connect MIDI** and allow access. Select an input to capture notes and velocities. Live entry uses the built-in piano. Select an output and choose **Done** or save a take with **Stop & use**. Play a MIDI pattern or a piano take to send note events to the chosen port. Audio clips play through the browser.

For a MIDI-equipped piano, configure the receiving instrument or interface to listen on channels 1 and 2. Tape A sends on channel 1, Tape B on channel 2. Check the instrument’s volume first. The on-screen volume adjusts outgoing note velocity. Close the output indicator above the note display to switch back to the built-in piano. MIDI playback pauses when the tab is hidden.

Microphone and hardware MIDI require HTTPS or localhost and browser permission. If Web MIDI is unavailable, the on-screen piano and computer keyboard still work.

## Development

GitHub Pages serves the root of `main`. All runtime files are local. There is no build step or application server.

```sh
python3 -m http.server 8756 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8756/). Run `npm test` with Node.js 20 or later for the timing and selection tests. To run the browser checks, leave the server running and use the following commands in another terminal. Playwright uses a simulated microphone and MIDI ports.

```sh
npm install
npx playwright install chromium
npm run test:browser
```

See [asset credits](assets/CREDITS.md) for the piano samples and font.
