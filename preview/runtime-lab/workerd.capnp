using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    (name = "candidate", worker = (modules = [(name = "worker.mjs", esModule = embed "worker.mjs")],
      compatibilityDate = "2026-12-17", compatibilityFlags = ["nodejs_compat"],
      bindings = [(name = "ASSETS", service = "assets")])),
    (name = "probe", worker = (modules = [(name = "probe.mjs", esModule = embed "probe.mjs")],
      compatibilityDate = "2026-12-17", compatibilityFlags = ["nodejs_compat"])),
    (name = "assets", disk = (path = "assets", writable = false))
  ],
  sockets = [
    (name = "candidate", address = "127.0.0.1:0", http = (), service = "candidate"),
    (name = "probe", address = "127.0.0.1:0", http = (), service = "probe")
  ]
);
