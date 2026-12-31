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

OpenCode reads these sources in order. Later sources replace shield selections
and scalar values and extend policy lists:

1. Bundled [`sandbox.json`](sandbox.json)
2. User file: `~/.config/opencode/sandbox.json`
3. Project file: `.opencode/sandbox.json`
4. Plugin options

The plugin ignores unknown fields. `/sandbox` lists them and their sources.
Invalid values for recognized fields stop execution.

An absolute `XDG_CONFIG_HOME` replaces `~/.config`. The plugin creates the user
file from the bundled policy on first use.

The bundled policy allows project writes while protecting `.env`, `.env.*`,
`*.pem`, `*.key`, and the sandbox and launch files. Each shielded command gets a
fresh policy. Policy rules take precedence over tool approvals.

### Choose shields

Set the host's `shields` list to `[]` for process tracking and resource limits
without shields. The defaults are `linux.shields: ["container"]`,
`macos.shields: ["seatbelt"]`, and `windows.shields: ["appcontainer"]` (`lpac`
mode). See [Linux shields] for `machine` prerequisites and layering order.

For `restricted-user`, follow the [Windows setup] and set `windows.shields` to
`["restricted-user"]`. Set `windows.allowAdditiveGrants` to `true` only if you
accept that grants add to the account's existing rights.

### Configure launches

In `/sandbox`, press Tab to toggle **Launch**. It shows each limit's source and
flags unsupported limits or invalid files. Press **R** to reload.

Set limits for shell commands in `~/.config/opencode/launch.json` or
`.opencode/launch.json`. The user file follows `XDG_CONFIG_HOME` like
`sandbox.json`. Move any `resources` section out of `sandbox.json` and plugin
options before running commands.

```json
{ "resources": { "memory": "2G", "cpu": 0.5, "pids": 64 } }
```

Only `resources.memory`, `resources.cpu`, `resources.pids`,
`supervision.timeoutMs` and `supervision.graceMs` are accepted. The lower limit
wins, and invalid settings stop the launch. OpenCode controls ownership, working
directory, transport and standard streams. See [launch settings] and [resource
limits].

### Allow network access

By default, network access goes through the HTTP proxy. Add hosts to
`network.allowedDomains` before launch. `network.deniedDomains` takes
precedence.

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

On macOS and Linux, the integration tests exercise OpenCode's shell API with
local fixtures. Install `@opencode/cli@2.6.7` with lifecycle scripts enabled and
put `opencode` on `PATH`. The fixtures require Bash, curl and a working Seatbelt
or container shield. The live shell fixtures do not run on Windows.

Run these commands from the repository root with optional dependencies enabled
so npm installs the native binary for your platform:

```sh
npm ci
npm run ci:fmt
npm run ci:lint
npm run ci:check
npm run ci:test
```

## Publish

Configure npm trusted publishing for `landstrip/opencode-landstrip` and
`publish-npm.yml`. No local npm login is required. Follow the [Orgwide guide] to
prepare the release and push the signed tag.

Run `make publish-check VERSION=X.Y.Z` to check existing uploads and verify the
tarball and SHA-256 receipt in `.git/releases/X.Y.Z/`. Set `ASSETS` to use
another directory.

`make publish VERSION=X.Y.Z` verifies the tag on GitHub and stages a draft. The
tagged workflow publishes with npm provenance. Retry with the same files. A
checksum or provenance mismatch stops publication.

[Orgwide guide]: https://github.com/landstrip/orgwide/blob/main/landstrip.md

## License

[Apache-2.0](LICENSE).

The [screenshot notice](ARTWORK.md) covers only the Acme demo material (© 2026
Jarkko Sakkinen, [CC BY-SA 4.0]), not third-party interfaces or marks.

[CC BY-SA 4.0]: https://creativecommons.org/licenses/by-sa/4.0/
[Linux shields]: https://landstrip.github.io/landstrip.1.html#Linux
[Windows setup]: https://www.npmjs.com/package/@landstrip/landstrip#windows
[launch settings]: https://landstrip.github.io/landstrip.1.html#LAUNCH
[resource limits]: https://landstrip.github.io/landstrip.1.html#Resource_limits
[landstrip(1)]: https://landstrip.github.io/landstrip.1.html#POLICY
