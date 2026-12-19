<div align="center">

<a href="https://acroparty.com"><img src="server/og/og.jpg" alt="AcroParty: Make it up · Vote it up · Win the night" width="720"></a>

### [▶ Play now at acroparty.com](https://acroparty.com)

Free · No sign-up · Works great on your phone

</div>

---

**AcroParty** is a free multiplayer word party game, inspired by the 90s classic Acrophobia. Everyone gets the same random acronym and makes up what it stands for. Then everyone votes on the funniest (or cleverest) answer. You don't need a download or an account. Just share a room code with some friends and play.

## How It Works

Everyone in the room gets the same acronym, for example **BFHT**. You have 60 seconds to write a phrase whose words start with those letters, in order. Then all the answers are shown anonymously and everyone votes for their favorite.

> Acronym: **BFHT**
>
> - "Butterflies Find Hats Terrifying" (3 votes ⭐)
> - "Bring Food Here Tonight" (2 votes)
> - "Bob Finally Hit Timeout" (1 vote)

Every vote is worth points. Points add up over the rounds, and the highest score at the end wins.

## How to Play

1. Go to **[acroparty.com](https://acroparty.com)** on your phone or computer
2. Enter a nickname (no sign-up needed)
3. **Create a room**, then share the invite link or the 4-letter room code with friends. Or **join a room** with a code someone sent you.
4. The host picks how many rounds to play (3–10) and starts the game
5. Each round, type an answer that fits the acronym before the 60-second timer runs out
6. Vote for your favorite answer (you can't vote for your own)
7. See who wrote what, collect your points, and go again!

You can also **join as a spectator** to watch without playing.

## Features

- **Up to 10 players** per room, plus spectators
- **Live chat** all game long, and trash talk is encouraged
- **3 to 10 rounds**, for a quick game or a marathon
- **Host controls**: kick players, change settings, start a new game
- **Built for phones first**, and it works on any modern browser

## Scoring

| Action | Points |
|---|---|
| Each vote your answer receives | +1 per vote |
| Speed bonus: fastest answer that gets at least one vote | +2 |
| Winner's bonus: most votes (a tie goes to the earlier answer) | +1 per letter in the acronym |
| You voted for the round winner | +1 |

If the round winner didn't vote, they lose the winner's bonus.

## A Little History

Acrophobia started on IRC in the mid-1990s as a chat-room game run by a bot. In 1997, Berkeley Systems released a graphical version on its bezerk.com game network. It became one of the most loved multiplayer games of the early web. It needed no fast reflexes, just wit and wordplay, and the other players' creativity was the whole show. Regulars built close communities around their favorite rooms.

The bezerk.com service eventually shut down, and fans have been bringing the game back in different forms ever since. AcroParty is one of those revivals, built for the modern web and for playing on your phone.

📺 [Watch a video of the original game](https://youtu.be/v8UVyXoWUfo)

*AcroParty is an independent fan project. It is not affiliated with the original Acrophobia or its rights holders.*

## Other Versions of the Game

Other projects that bring Acrophobia back:

- [Acrophobia (acrophobia.app)](https://acrophobia.app/): a modern revival, free on iOS, Android, and the web
- [The Acro Game](https://theacrogame.com/): a browser-based multiplayer acronym game with live rooms and a leaderboard
- [Acroverse](https://acroverse.tv/): a free acronym game with live multiplayer rounds, a Daily Acro, and weekly picture-caption challenges

---

## Running It Yourself

You'll need **Node.js 22** or later.

```bash
git clone https://github.com/TroyWolf/AcroParty.git
cd AcroParty
npm install

# Development (hot reload for both server and client)
npm run dev

# Production (builds the client and serves everything on one port)
npm start
```

In development, the client runs at `http://localhost:5173` and the game server runs at `http://localhost:3001`. In production, everything is served from one server on port `3001`, or on the port set in `PORT`.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the server listens on |
| `NODE_ENV` | *(unset)* | Set to `production` to serve the built client |

### Sounds

The music and sound effects are licensed assets, so they **aren't included** in this repo. The game runs fine without them, just with no sound. To add your own, see [client/public/sounds/README.md](client/public/sounds/README.md) for the file names the game expects and when each one plays.

### Tech Stack

- **Server:** Node.js, Express, Socket.io
- **Client:** React and Vite, with CSS Modules
- **No database:** all game state is kept in memory, so it's fast and easy to deploy
- **No accounts:** players only pick a nickname, and nothing is kept between sessions

## Contributing

Bug reports, ideas, and pull requests are welcome. Please [open an issue](https://github.com/TroyWolf/AcroParty/issues) or [send a pull request](https://github.com/TroyWolf/AcroParty/pulls).

## License

The code is released under the [MIT License](LICENSE).

The MIT License does not cover the AcroParty name and logo, so please use your own branding for a fork. The music and sound effects on acroparty.com are licensed separately and are not part of this repository.

---

<div align="center"><i>In memory of the original Acrophobia and the weird, wonderful communities that formed around it.</i></div>
