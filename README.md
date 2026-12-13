# furnish-self-service.github.io

The Furnish homepage and versioned documentation are published at <https://furnish-self-service.github.io/>.

- `src/index.html`: the homepage. `src/docs.html`: the docs page template.
- `assets/`: styles (Furnish design tokens), the Bricolage Grotesque font, the logo, [Lucide](https://lucide.dev) icons (ISC) and system logos from [Simple Icons](https://simpleicons.org) (CC0). The Windows logo is drawn separately. `<icon name="…" />` in the HTML inlines `assets/icons/<name>.svg`.
- The docs and screenshots live in the Furnish repository (`docs/site/`), so they change with the code. The build discovers the releases on GitHub. `versions.json` holds reviewed revisions of the guides and the alpha checkout. Pages may declare a sidebar group and a previous page slug in their front matter. The previous slug preserves section bookmarks when splitting a guide.

```sh
npm ci
npm test
node prepare.mjs
# For each requested ref, provide a checkout in furnish/<ref>, as in .github/workflows/pages.yml.
jq -r '.versions[].ref' furnish/site.json
FURNISH_main=../furnish npm run build -- furnish/site.json
python3 -m http.server -d dist
```

The screenshots are made with `docs/screenshots/run.sh` in the Furnish repository.

## Editing the website

Use the [Furnish writing guide](https://github.com/furnish-self-service/furnish/blob/main/docs/writing.md) for product terms, audience research and examples. The Website workflow pins the Vale script and rules to the reviewed Furnish commit in `VALE_REF`, independently of the alpha guides. To reproduce the check locally, set `VALE_REF` to that SHA, check it out in `furnish/$VALE_REF` and run `bash "furnish/$VALE_REF/scripts/check-prose.sh" README.md src/*.html`. Update the pin when adopting changes to the writing rules.

To publish a documentation correction between releases, add the released version and the reviewed commit SHA to `versions.json`. Check the guide against that release. A documentation pin changes only that version’s guide source and screenshots. GitHub still selects the current release and its downloads.

## Publishing a stable release

No version list update is needed. The [latest GitHub release](https://github.com/furnish-self-service/furnish/releases/latest) selects the homepage, installation commands and default guides. The website accepts published stable `vX.Y.Z` tags only. It also builds earlier releases in numeric order and keeps alpha available separately. A newer release with assets still undergoing verification cannot take over before Furnish marks it latest.

The Website workflow checks for a change every 15 minutes. GitHub may delay scheduled runs. If the public pages already show the current release, the check skips the build and deployment. The daily full build also refreshes the alpha guides. Pushes to main and manual runs always rebuild. Pull requests build and test without deploying.

For immediate updates, the Furnish release workflow can dispatch `pages.yml` on this repository's main branch after stable promotion. Set the optional Actions secret `WEBSITE_DISPATCH_TOKEN` in **furnish-self-service/furnish** to a fine-grained token scoped to **furnish-self-service/furnish-self-service.github.io** with **Actions: Read and write**. The built-in workflow token is scoped to the calling repository. Scheduled checks need no extra credentials.

A dispatch may supply `expected_version` (for example, `0.4.0`). A mismatch with GitHub's latest release stops the build. Discovery, checkout and rendering use one release snapshot. Missing assets or an API error stop publication and leave the deployed site in place.

After deployment the workflow checks the public [homepage](https://furnish-self-service.github.io/), versioned downloads and [default docs](https://furnish-self-service.github.io/docs/), allowing time for the Pages cache to refresh. To retry, run **Website** on main in the Actions tab. Leave the version blank to use the current stable release.
