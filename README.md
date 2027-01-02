# opencode-landstrip

Landstrip manages process trees and resource limits for commands from OpenCode's
`shell` tool and shell API. The plugin selects a shield by default to restrict
file and network access. With a shield active, it also checks paths for `read`,
`write`, `edit`, `patch`, `glob` and `grep` against the policy.

![OpenCode permission prompt in the Acme catalog demo](screenshot.png)

## Install the plugin

On Linux and macOS, use OpenCode 2.0.18 or later. On Windows, use an OpenCode
build with the `experimentalBeforeLaunch` shell hook so commands are authorized
before Landstrip wraps them. Choose one scope for the server and UI plugins:

```sh
opencode plugin install opencode-landstrip          # current project
opencode plugin install opencode-landstrip --global # all projects
```

OpenCode starts the command only after Landstrip setup succeeds.

## Check or change shields

Open `/sandbox` to review the policy and check host support for the current
selection. Press **R** to refresh. Select shields with Left or Right and press
Enter to apply. To disable shields, select **none** and press Enter again to
confirm. Esc cancels the confirmation or closes the pane.

The selection updates the project file if it sets shields for this host;
otherwise it updates the user file. If plugin options set shields, edit them
there.

## Configure the policy

OpenCode reads these sources in order. Later sources extend policy lists and
replace shield selections and other scalar values. For each limit, the lowest
value wins:

1. Bundled [`sandbox.json`](sandbox.json)
2. User file: `~/.config/opencode/sandbox.json`
3. Project file: `.opencode/sandbox.json`
4. Plugin options

The plugin ignores unknown fields. `/sandbox` lists them and their sources.
Invalid values for recognized fields stop execution.

An absolute `XDG_CONFIG_HOME` replaces `~/.config`. The plugin creates the user
file from the bundled policy on first use.

With a shield enabled, the bundled policy allows project writes while protecting
`.env`, `.env.*`, `*.pem`, `*.key`, and both `sandbox.json` files. Policy rules
take precedence over tool approvals.

### Choose shields

Set the host's `shields` list to `[]` for process tracking and resource limits
without shields. The defaults are `linux.shields: ["container"]`,
`apple.shields: ["seatbelt"]`, and `windows.shields: ["appcontainer"]` (`lpac`
mode). See [Linux shields] for `machine` prerequisites and layering order.

For `restricted-user`, follow the [Windows setup] and set `windows.shields` to
`["restricted-user"]`. Set `windows.allowAdditiveGrants` to `true` only if you
accept that grants add to the account's existing rights.

### Set command limits

Set `limits` under `linux`, `apple` (macOS), or `windows` in `sandbox.json` or
plugin options, not at the top level. Only the current host's limits apply, with
or without shields. Landstrip uses the shorter of OpenCode's shell timeout and
`timeoutMs`.

```json
{
  "linux": {
    "limits": {
      "memory": "2G",
      "cpu": 0.5,
      "pids": 64,
      "timeoutMs": 30000,
      "graceMs": 1000
    }
  },
  "apple": {
    "limits": { "timeoutMs": 30000, "graceMs": 1000 }
  },
  "windows": {
    "limits": { "memory": "2G", "cpu": 0.5, "pids": 64, "timeoutMs": 30000 }
  }
}
```

Each field is optional. Specify memory in bytes or as a size string. The command
timeout and termination grace period are in milliseconds. See [resource limits]
for platform support.

In `/sandbox`, press Tab to see **Limits** from the user and project files. The
pane shows the source of each limit and flags unsupported limits or invalid
files. Press **R** to reload.

### Allow network access

With a shield enabled, network access goes through the HTTP proxy by default.
Add hosts to `network.allowedDomains` before launch. `network.deniedDomains`
takes precedence.

For Windows AppContainer, set `windows.allowLoopback` to `true` to reach the
proxy. **This also grants access to other local loopback services.**

### Approve requests

On Linux, the terminal UI prompts during execution. Choose **Allow once** for
this run or **Allow for session** for the session. For files and Unix sockets,
**Allow for project** saves a project rule. **Allow globally** saves a user
rule.

For headless Linux runs, configure access in advance. The monitor grants only
filesystem requests that match policy. On macOS and Windows, permissions stay
fixed from launch.

Set `interactive` to `false` in `opencode.json` to let policy decide every
request:

```json
{
  "plugins": [
    { "package": "opencode-landstrip", "options": { "interactive": false } }
  ]
}
```

See [landstrip(1)] for policy rules.

## Check the package

On macOS and Linux, install `@opencode/cli@2.6.7` with lifecycle scripts enabled
and put `opencode` on `PATH`. The local shell API fixtures require Bash, curl
and a working Seatbelt or container shield. They do not run on Windows.

Run the checks from the repository root. Keep npm's optional dependencies
enabled to install the native binary for your platform:

```sh
npm ci
npm run ci:fmt
npm run ci:lint
npm run ci:check
npm run ci:test
```

## Publish

Follow the [Orgwide guide] for npm trusted publishing, signed tags and retries.
Use `publish-npm.yml` in `landstrip/opencode-landstrip`.

Run `make publish-check VERSION=X.Y.Z` to check existing uploads and verify the
tarball and SHA-256 receipt in `.git/releases/X.Y.Z/`. Set `ASSETS` to use
another directory.

`make publish VERSION=X.Y.Z` verifies the tag on GitHub and stages a draft. The
tagged workflow publishes with npm provenance. Checksum or provenance mismatches
stop publication.

[Orgwide guide]: https://github.com/landstrip/orgwide/blob/main/landstrip.md

## License

[Apache-2.0](LICENSE).

The [screenshot notice](ARTWORK.md) covers only the Acme demo material (© 2026
Jarkko Sakkinen, [CC BY-SA 4.0]), not third-party interfaces or marks.

[CC BY-SA 4.0]: https://creativecommons.org/licenses/by-sa/4.0/
[Linux shields]: https://landstrip.github.io/landstrip.1.html#Linux
[Windows setup]: https://www.npmjs.com/package/@landstrip/landstrip#windows
[resource limits]: https://landstrip.github.io/landstrip.1.html#Resource_limits
[landstrip(1)]: https://landstrip.github.io/landstrip.1.html#POLICY
