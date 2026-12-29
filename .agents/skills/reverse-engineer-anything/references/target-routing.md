# Target routing

Detailed routing for each target type: the first tool, its prerequisites,
how to page or select results, and what a result does and does not prove.
SKILL.md keeps the compact routing table; read the section for the target
at hand before calling its tool.

## Applications, packages and bundles

- ASAR or extracted JavaScript/Electron tree:
  `analyze_javascript_application`. To find a few files in a packaged
  `app.asar`, open it with `open_binary`, start with `inspect_artifact`
  using `detail: "summary"`, then analyze the selected files with
  `source_paths`. When you intend to retain digest contradictions from
  re-signed unpacked companions, pass `integrity_policy: "record-and-continue"`
  starting with `inspect_artifact`. See the
  [JavaScript applications reference](javascript-applications.md).
- Archive/package member inventory (ZIP/APK/IPA/MSIX/AppX, DMG, or a PyInstaller
  executable): `open_binary` with the supplied local path; use `inspect_artifact`
  when its graph and findings help answer the question. A PyInstaller CArchive
  is the application layer; the bootloader is only the native prefix. Start with
  `detail: "summary"` for large inventories, then use retained inventory views
  for selected member fields/pages. A complete small inventory can cost less
  than extra calls and schemas. Runtime options are metadata, not files.
  Compact delivery still inventories and hashes members. See the
  [Python packaged applications guide](https://github.com/morluto/rea/blob/main/docs/python-packaged-applications.md).
- Bun `--compile` executable: `open_binary`, then `inspect_artifact`; the Bun
  module graph is the application layer. Extract stored modules and analyze the
  JavaScript. See [Bun standalone executables](https://github.com/morluto/rea/blob/main/docs/bun-standalone.md).
- Deno `deno compile` executable: `open_binary`, then `inspect_artifact`; the
  embedded virtual filesystem is the application layer. Extract stored files and
  analyze compatible JavaScript. Environment-file values and CA certificate bytes
  are retained in local Evidence with their counts and byte lengths. The npm
  snapshot length is reported and not decoded, and the executable is not run. See
  [Deno compile executables](https://github.com/morluto/rea/blob/main/docs/deno-standalone.md).
- Apple app plist, Interface Builder, asset catalog, or keyed archive resources:
  `open_bundle_resources`, then the selected resource tool. This does not
  require `CFBundleExecutable` or a deep provider. Resource sessions have no
  executable digest or binary snapshot; use `open_binary` for native code.
- Android APK code, classes, methods, or incoming references:
  `inspect_android_package`, then focused Android tools when advertised.
  Archive member inventory still uses the archive route above.
- Managed PE/CLI assembly: `inspect_managed_artifact`. One that embeds
  manifest resources also inventories them with `inspect_artifact` as
  `dotnet-assembly`; extract a `.g.resources` member and inspect it as a
  resource set; decode its `.baml` views with `inspect_baml`. An assembly
  that references Google.Protobuf: `recover_protobuf_descriptors` returns its
  `.proto` files and a FileDescriptorSet for capture decoding. To map an
  application's features, `inventory_managed_features` lists its enums,
  the enum constants its calls pass (such as localization keys) and its
  GUID literals, with CIL sites.
- .NET resource set (`.resources`, such as a WPF assembly's `.g.resources`
  holding BAML): `inspect_artifact` without a provider, then
  `extract_artifact` for selected members. Serialized objects are listed by
  type and never deserialized. See
  [.NET resource sets](https://github.com/morluto/rea/blob/main/docs/guides/managed/dotnet-resources.md).
- UEFI firmware volumes and NVAR stores: use bundled `inspect_artifact`.
  For external firmware scanning or extraction on Linux, use
  `inspect_firmware_regions` or `extract_firmware` with caller-supplied
  Binwalk or Unblob. Extraction needs a caller-selected new absolute output
  directory. See the [firmware guide](https://github.com/morluto/rea/blob/main/docs/guides/firmware/firmware-analysis.md).
- ESP32-family app or bootloader image (`0xE9` magic): `inspect_artifact`
  without a provider. An ESP8266 image shares the magic: open it with
  `format: "esp8266-image"`. See the ESP section of
  `native-and-artifacts.md`.
- .NET NativeAOT PE/ELF: native Ghidra analysis. Native code can yield pseudocode;
  consult the NativeAOT workflow in `native-and-artifacts.md` for
  optional metadata recovery and its supported host/layout boundary.

## Runtime, browser and environments

- Native program behavior, live calls, instrumentation, or command-run effects:
  choose the matching [native runtime workflow](runtime-observation.md#native-runtime-questions).
  `open_binary` and `trace_native_values` establish static facts; they do not
  observe execution. Runtime tools have distinct launch, attach, mutation and
  cleanup effects, and do not require a preliminary static session unless their
  own contract says so.
- User-owned browser page already open: `list_browser_targets`.
- Passive traffic capture of a SPA: the default scope is the page's own origin,
  and data APIs usually live on another origin. Discover API origins from
  absolute URLs in loaded bundles or script text via JavaScript analysis tools
  (another passive capture without those origins still scopes to the page
  origin, and `completeness.excluded` counts lack URLs). Pass both the page
  origin and those API origins in `allowed_origins` — the list replaces the
  default scope — and read `completeness.excluded` before reporting that an
  API is absent. For long captures with body shapes, use
  `export_evidence_bundle` instead of expecting an inline result.
- Browser action the agent must perform (click, type, navigate):
  `capture_browser_scenario` with declared actions. See
  [runtime observation](runtime-observation.md) for connect/launch
  and the focused follow-up browser tools.
- Agent environment (AgentEnv bundle) of a web application: read
  [environments](environments.md) before recording; it records with
  `capture_browser_scenario` and writes the bundle with `export_environment_bundle`.
- Task for a desktop application's exported environment, from a
  `capture-desktop-application` folder: read
  [desktop application tasks](environments.md#tasks-for-a-desktop-application-environment).
- Environment of a Linux desktop app with a task, from a request such as
  "build me an Inkscape environment where the agent changes a poster's
  headline": read [desktop builds](desktop-build.md). You drive the
  app on a build computer from `start_build_computer`, then export and witness.
- User-owned Electron runtime already open: `list_electron_targets`. Before an electron-main Inspector attempt, check packaged fuses with `inspect_electron_fuses`; disabled `EnableNodeCliInspectArguments` means the app ignores `--inspect`.
- Shipped application exposure for a local `.app`, install directory, ASAR, or executable: `audit_release_exposure` / `rea audit-release-exposure`. Each check has a stable id, a status, and fixed remediation. Unknown and unassessed checks stay in the report. This does not establish that an application is secure. Credential-marker hits report the rule id and location only. See [release exposure](https://github.com/morluto/rea/blob/main/docs/release-exposure.md).

## Network, packet and signal recordings

- Fiddler Everywhere traffic or a native `.saz` capture: read the
  [Fiddler workflow](runtime-observation.md#fiddler-everywhere-traffic-debugging).
  Inspect saved SAZ with `inspect_web_network_capture` and `format: "saz"`;
  connect Everywhere's separate MCP server for live traffic.
- Retained HAR/SAZ/native mitmproxy/aioquic qlog capture: `inspect_web_network_capture`. Select
  original record ordinals when useful; inspect producer fields and byte/number
  sidecars without fetching recorded URLs or claiming live attribution. HAR/SAZ/qlog
  old-generation heap is `REA_CAPTURE_DECODER_OLD_GENERATION_MIB` (default 192 MiB,
  floor 8, maximum 16384), set where REA starts. Host memory and `NODE_OPTIONS` do not
  raise it. See
  [historical captures](https://github.com/morluto/rea/blob/main/docs/guides/web/web-network-captures.md) for the exact upstream
  profile and credential exclusions. Qlog support starts with aioquic 1.5.0
  JSON 0.3; stream coverage and endpoint loss declarations do not recover bodies
  or establish network loss. Prefer detail summary, then kind qlog trace/stream
  pages; select one trace, stream ID and direction for contribution/range pages.
  Facts retain all-recorded-events-before-selection scope. Other qlog layouts
  and PCAP correlation are unsupported.
- Packet-field discovery: `inspect_packet_fields` searches installed protocols
  and field names/types before choosing fields for `inspect_packet_capture`.
  Query/page the relevant records; registrations do not establish observed traffic.
- Recorded packet captures: `inspect_packet_capture` with selected TShark fields,
  display filters and decode-as rules. Requires Linux, util-linux prlimit and
  TShark 4.x on an absolute `PATH` entry or via the optional absolute
  `REA_TSHARK_COMMAND` override; see
  [capture guide](https://github.com/morluto/rea/blob/main/docs/guides/data/packet-captures.md).
  Packet limits count input packets before filtering. Output defaults to 50 matching
  frames; use `match_offset` / `match_limit` for later pages, or explicit null
  limit for complete matching output. Preserve the source digest across pages.
  This does not perform live capture.
  For address/DNS/SNI/protocol summaries use `inspect_pcap_capture` with MCP
  detail summary, then retained kind pcap pages. Requires Wireshark 4.x tshark
  and capinfos, with Linux prlimit or Windows Job Objects; see
  [packet summaries](https://github.com/morluto/rea/blob/main/docs/guides/data/pcap-analysis.md).
  Select an exact DNS question for address pages; page exhaustion does not prove
  network completeness. This reads recordings and does not acquire traffic.
- Decoder discovery: `inspect_signal_decoders` searches installed decoder IDs
  or selected decoder help, including channels and options. Query and page the
  relevant details before choosing settings; this does not scan hardware.
- Recorded logic/signal traces: `decode_signal_recording` with explicit decoder,
  channel and protocol settings. On Linux with util-linux prlimit, supply sigrok-cli 0.7.2 through
  `REA_SIGROK_COMMAND`; see [recording guide](https://github.com/morluto/rea/blob/main/docs/guides/signals/signal-recordings.md).
  Output defaults to 50 literal lines; select annotation classes and page with
  `line_offset` / `line_limit`, or explicit null for all remaining output.
  Window counts are display lines, not annotations or samples. Preserve source digests across pages.
  This reads existing files; it does not acquire hardware signals.

## Target-free file formats

- Explicit local file in a format with a dedicated target-free tool: call that
  tool with the file path. These tools need no active target or disassembler
  unless their description names a caller-supplied host tool. Their descriptions
  state supported layouts, defaults, paging and limits; the linked guides give
  the workflow. Prefer `detail: "summary"` with retained `inspect_analysis_view`
  pages when the tool offers them and the inventory is large. A missing table or
  section is observed absence of that declaration in this file, not proof the
  behavior or metadata never existed.
  - WebAssembly: `inspect_wasm_artifact` with WABT through
    `REA_WABT_BIN_DIRECTORY`; select JavaScript glue and candidate paths
    explicitly ([WASM guide](https://github.com/morluto/rea/blob/main/docs/guides/wasm/wasm-artifacts.md)).
  - APK, ZIP or AAB signing: `inspect_apk_signature`, identity and integrity
    rather than a trust verdict ([APK signature guide](https://github.com/morluto/rea/blob/main/docs/apk-signature.md)).
  - EVM bytecode: `inspect_evm_interface`; selectors, arguments and mutability
    are inferred candidates ([EVM bytecode guide](https://github.com/morluto/rea/blob/main/docs/guides/evm/evm-bytecode.md)).
  - Go build metadata or static `(ptr, len)` strings: `inspect_go_binary`
    ([Go binary guide](https://github.com/morluto/rea/blob/main/docs/guides/native/go-binaries.md)).
  - Rust cargo-auditable dependencies: `inspect_rust_binary`; for selected
    crates, pass a `packages` `view` on the first call
    ([Rust binary guide](https://github.com/morluto/rea/blob/main/docs/rust-binaries.md)).
  - A Rust library with `uniffi_*` / `UNIFFI_META_*` exports:
    `inspect_uniffi_library` recovers its objects, methods, functions and
    checksums without loading it
    ([UniFFI guide](https://github.com/morluto/rea/blob/main/docs/guides/native/uniffi-libraries.md)).
  - Embedded CUDA/HIP code objects: `inspect_gpu_code_objects`; inventory
    targets first, then decode selected payloads.
  - GGUF or safetensors declarations: `inspect_model_artifact`; do not infer
    model behavior from declared architecture or tensor types
    ([model file guide](https://github.com/morluto/rea/blob/main/docs/model-artifacts.md)).
  - Unity IL2CPP `global-metadata.dat`: `inspect_il2cpp_metadata`; pass the
    matching native binary as `binary_path` to link method addresses
    ([IL2CPP metadata guide](https://github.com/morluto/rea/blob/main/docs/il2cpp-metadata.md)).
  - Maven `pom.xml` or Gradle `.module`: `inspect_maven_gradle_metadata`
    ([Maven and Gradle guide](https://github.com/morluto/rea/blob/main/docs/maven-gradle-metadata.md)).
  - PE tables: `inspect_pe_certificates`, `inspect_pe_imports`,
    `inspect_pe_load_config` and `inspect_pe_resources`; PE or ELF exports:
    `inspect_native_exports`. Signatures are not verified
    ([certificates](https://github.com/morluto/rea/blob/main/docs/pe-certificates.md),
    [imports](https://github.com/morluto/rea/blob/main/docs/pe-imports.md),
    [load configuration](https://github.com/morluto/rea/blob/main/docs/pe-load-config.md)).
  - Windows `.lnk` shortcut: `inspect_windows_shortcut`; the target is not
    resolved ([shortcut guide](https://github.com/morluto/rea/blob/main/docs/guides/native/windows-shortcut.md)).
  - ELF, PE and Mach-O hardening: `inspect_binary_hardening`; use
    `inspect_signature` for Mach-O hardened runtime
    ([hardening guide](https://github.com/morluto/rea/blob/main/docs/binary-hardening.md)).
  - ELF declarations: `inspect_elf_notes`, `inspect_elf_debug_link` (pass
    `candidate_path` only for a debug file you already selected),
    `inspect_elf_dependencies` and `inspect_elf_unwind_ranges`. Relocatable
    objects use `inspect_kernel_module`; core dumps use
    `inspect_recorded_crash`
    ([notes](https://github.com/morluto/rea/blob/main/docs/elf-notes.md),
    [debug files](https://github.com/morluto/rea/blob/main/docs/guides/native/elf-debug-link.md),
    [dependencies](https://github.com/morluto/rea/blob/main/docs/elf-dependencies.md),
    [unwind ranges](https://github.com/morluto/rea/blob/main/docs/guides/native/elf-unwind-ranges.md)).
  - DWARF compile units, including the DWARF file inside a `.dSYM`:
    `inspect_dwarf_units` ([DWARF guide](https://github.com/morluto/rea/blob/main/docs/guides/native/dwarf-units.md)).
  - Code that runs before `main` or at exit in ELF or Mach-O:
    `inspect_native_initializers`
    ([initializer guide](https://github.com/morluto/rea/blob/main/docs/guides/native/native-initializers.md)).
  - Apple `.ips` crash report: `inspect_apple_ips`; `join_path` matches one
    local Mach-O or dSYM ([Apple IPS guide](https://github.com/morluto/rea/blob/main/docs/apple-ips.md)).
  - Linux kernel module: `inspect_kernel_module`; kernel version and
    `CONFIG_*` options: `inspect_kernel_build_config`. Decompress unsupported
    containers into a separate file with an external codec, then inspect the
    result ([kernel modules](https://github.com/morluto/rea/blob/main/docs/kernel-modules.md),
    [kernel build config](https://github.com/morluto/rea/blob/main/docs/guides/native/kernel-build-config.md)).
  - Debian `.deb`: `inspect_deb_package` for control metadata and archive
    inventory. See [Debian packages](native-and-artifacts.md#debian-packages).
  - CPython `.pyc`: `inspect_python_pyc`; Erlang `.beam`:
    `inspect_erlang_beam`; NuGet `.nupkg`: `inspect_nuget_nupkg`; VS Code
    `.vsix`: `inspect_vsix_package`
    ([pyc](https://github.com/morluto/rea/blob/main/docs/python-pyc.md),
    [BEAM](https://github.com/morluto/rea/blob/main/docs/erlang-beam.md),
    [NuGet](https://github.com/morluto/rea/blob/main/docs/guides/managed/nuget-nupkg.md),
    [VSIX](https://github.com/morluto/rea/blob/main/docs/guides/managed/vsix-package.md)).
  - YARA rules the caller supplies against one local file:
    `inspect_yara_matches` with the file and `rule_paths`, run by the installed
    `yara` command ([YARA guide](https://github.com/morluto/rea/blob/main/docs/guides/native/yara-matches.md)).
  - SQLite snapshot: `inspect_sqlite_database`; read the schema first and
    supply a quiescent snapshot rather than a live database/WAL pair
    ([SQLite guide](https://github.com/morluto/rea/blob/main/docs/guides/data/sqlite-databases.md)).
  - OCI image-layout directory (`oci-layout`, `index.json`, `blobs/`):
    `inspect_oci_image_layout` with the directory path. It does not unpack a
    tar, decompress layers, execute the image or contact a registry; missing
    blobs and digest mismatches are findings. Env values are kept unless
    `include_env_values` is false
    ([OCI image layouts guide](https://github.com/morluto/rea/blob/main/docs/guides/artifacts/oci-image-layout.md)).
  - Linux ELF layout, symbols, relocations or static mitigations:
    `inspect_binary_layout` with caller-supplied pwntools
    ([offline binary guide](https://github.com/morluto/rea/blob/main/docs/guides/native/binary-diagnostics.md)).
  - Linux ELF core: `inspect_recorded_crash`; historical PIDs do not select
    live processes. Request `include_debugger_context` only when core-only
    mapping candidates help
    ([recorded crash guide](https://github.com/morluto/rea/blob/main/docs/guides/native/recorded-crashes.md)).

## Target selection, native engines and sessions

- Native executable, library, or analysis database: `open_binary`, then
  use focused analysis tools directly; call `binary_overview` when metadata or
  inventory context is useful and available from the selected provider. If
  automatic selection returns `capability_unavailable` with
  `selection_reason: "ambiguous"`, several providers are usable for the
  selected target. Choose one of the reported candidates and retry with its
  `provider_id`. Without an active target, `binary_session({})` shows host
  availability and leaves target support unknown.

For an existing IDA MCP configuration, use `open_binary` with the original
input binary and `provider_id: "ida"`. Only the Hex-Rays (`hexrays`) profile
also admits an existing `.idb` or `.i64`: pass the database path to start from
its saved annotations instead of a fresh auto-analysis. REA analyzes a private
copy and never writes the selected database.
The native attached profile binds the already-open GUI input by SHA-256 and
leaves its database open. The modern headless profile creates and closes an
owned private database without saving; it reuses
[mrexodia/ida-pro-mcp](https://github.com/mrexodia/ida-pro-mcp). See the
[IDA provider guide](https://github.com/morluto/rea/blob/main/docs/providers/ida-provider.md).
A registration naming the removed ida-pro-mcp 1.4 `"legacy"` protocol is
refused; follow the guide's
[legacy attached migration](https://github.com/morluto/rea/blob/main/docs/providers/ida-provider.md#migrate-a-legacy-attached-registration)
instead of editing the protocol value. No IDA profile provides direct callers;
check session availability and the guide's verification limits.
Proceed directly to `analyze_function`, pseudocode, or function/string searches
after opening; IDA does not supply `binary_overview`. Consult session availability
when composing broader workflows. Modern direct callers and unsupported dossier
facets remain unknown; live IDA results are not replayed from snapshots.

With `REA_KUNA_COMMAND` configured, `provider_id: "kuna"` answers procedure
lists, lookups, pseudocode, assembly and `analyze_function` from Kuna's cached
whole-program export. Callers/callees use a separate body-free graph shared by
the session; `xrefs` returns exact-address incoming sites and filters forwarding
aliases. These queries and inventory lookups do not trigger a C export. Indirect
targets remain unknown and can make relationship coverage partial. Reference
caches expire on close; a fresh CLI process repeats the native reference walk.
Typed references, CFG, raw-memory tools and annotations remain unsupported. A cold first
answer can come from a single-function run (its limitations say so); assembly
waits for the export. For pseudocode and assembly, `raw_result.source` names the
cached `.c`/`.asm` file and byte span, which you may search directly instead of
calling per function. See the
[Kuna provider guide](https://github.com/morluto/rea/blob/main/docs/kuna-provider.md).

If the user says only "my app" without a name, path, or target already selected
for this task, ask which app before searching for artifacts. Paths in unrelated
saved reports and nearby test fixtures do not select the user's target. Resolve
an actual human-readable app name to one clear installed artifact when possible;
ask when matches are ambiguous. Never choose an example app on the user's behalf.

In a target-free session, use `open_binary` to bind any archive/package or
native target whose analysis tool operates on the active target. Do not call an
unadvertised tool; inspect `binary_session` with `{}` and its
`result.tool_availability` for availability reasons and remediation. Expand each
group's `names` into entries, inheriting the inventory-level client requirements
unless the group overrides them. The grouped name union is the complete tool
inventory; use `tools/list` for canonical tool schemas. The default summary keeps
each provider candidate's availability and target-support status, code and
reason; `omitted_fields` lists what it leaves out. Request `{"detail": "complete"}`
only when you need an unavailable candidate's remediation, provider
diagnostics, candidate capability sets, or tool surface, effect and annotation
flags; in those closed flag vocabularies, listed
flags are true and omitted known flags are false. Provider candidate facts
describe possible providers, while top-level session capabilities describe the
current route and `analysis_provider_binding` names the selected provider. Do
not treat those scopes as interchangeable.

For editable Ghidra analysis that must survive a later agent process, select
the [owned Program checkpoint workflow](native-and-artifacts.md#continue-editable-ghidra-analysis-across-processes)
before making metadata edits. It is separate from Evidence/Unknown persistence.

For a Ghidra startup timeout on a large native target, follow
[deadline recovery](native-and-artifacts.md#ghidra-startup-deadline-recovery)
before abandoning deep analysis or repeating the same cold import. The default
330 seconds can be changed for new startup attempts through
`update_analysis_settings` using `ghidra.startup_timeout_ms`. Changing the
server's launch environment instead requires a new REA process.
