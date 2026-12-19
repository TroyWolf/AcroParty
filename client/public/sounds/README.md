# Sounds

The music and sound effects used on [acroparty.com](https://acroparty.com) are licensed from a third-party marketplace. That license doesn't allow them to be shared, so **they are not in this repository**. Git ignores every file in this folder except this README.

**The game works without them.** Every sound is played with errors ignored, so missing files just mean silence. To add audio to your own copy, put files with the names below in this folder. Vite serves this folder at `/sounds/`, and the files are copied into `client/dist/sounds/` when you build.

Use sounds you have the right to use: ones you made yourself, public-domain or CC0 sounds, or sounds licensed for your use.

## Expected files

The file names are exact and case-sensitive. To use a different name or format, change the path where the sound is played (listed in the table).

| File | When it plays | Notes | Played from |
|---|---|---|---|
| `Floating-in-Bliss.mp3` | Background music on every screen, after the first tap or click | Loops forever at 80% volume. Players can mute it, and the mute setting is saved in `localStorage`. Pick a calm track that loops cleanly. | `client/src/App.jsx` (through `hooks/useAudio.js`) |
| `letter-drop.mp3` | 1. Each tile of the acronym landing at the start of a round. 2. Each answer appearing on the results screen, except the winner. | Very short (under ½ s). It can play several times in a row quickly. Results use it at 35% volume. | `components/game/AcronymDisplay.jsx`, `components/game/ResultsPhase.jsx` |
| `countdown-5s.mp3` | Starts when 6 seconds are left in the submission phase | About 5 seconds of ticking or a countdown that ends on time-up | `components/game/SubmissionPhase.jsx` |
| `submission.mp3` | The local player submits an answer | Short "sent" sound | `components/game/SubmissionPhase.jsx` |
| `vote.wav` | The local player casts a vote | Short swoosh (WAV, not MP3) | `components/game/VotingPhase.jsx` |
| `player-join.mp3` | Another player joins the room | Short chime | `context/GameContext.jsx` |
| `winner.mp3` | The game-over screen appears | A fanfare of a few seconds | `components/game/GameOver.jsx` |

All paths in the last column are under `client/src/`.

## Tips

- Keep sound effects short and small. Most players are on phones, and each file is downloaded the first time it plays.
- Mobile browsers block audio until the user interacts with the page. The background music waits for the first tap. The sound effects only play after user actions, so they aren't affected.
