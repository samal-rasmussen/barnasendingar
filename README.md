# KVF Barnasendingar

[Hygg at barnasendingum](https://barnasendingar.vercel.app) við fjarstýringini. Sendingarnar verða spældar beinleiðis frá KVF. Undir **Foreldur** ber til at velja, hvussu nógvir partar verða vístir í senn. Eitt dýr vísir børnunum, hvussu nógvir partar eru eftir, og sovnar, tá ið liðugt er.

## Run locally

The site runs straight from [public/](public/). The catalogue is included. Playback needs a connection to KVF.

Use Node 22.22.2+ on the 22 line, 24.15+ on the 24 line, or 26 and up.

```sh
npm install
node --run serve
```

- [Browse the catalogue](http://localhost:4387/) with no limit by default.
- [Choose a theme](http://localhost:4387/#/snid) with the palette button on either grid. Each device remembers its own [layout](docs/design.md).
- [Open Foreldur](http://localhost:4387/#/foreldur) to try a [limited trip](docs/viewing-limits.md). With no code set, enter the four digits spelled out on screen. Back skips choosing a permanent code.
- [Watch the cartoons](http://localhost:4387/#/demo) without playing an episode. If the animal is already asleep, open **Foreldur** and choose **Byrja av nýggjum** to reset the trip.

## Development

- [Architecture](docs/architecture.md) follows a programme from the KVF catalogue through playback to bedtime.
- [AGENTS.md](AGENTS.md) covers project constraints, working agreements and [guides by task](AGENTS.md#documentation).
- [Testing](docs/testing.md) explains the fixtures and simulated playback. Install Chromium once with `npx playwright install chromium` for the browser tests.
