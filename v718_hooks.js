/* The ticket determines the outcome of each interview question. Keep these
 * mappings independent of displayed strings, translations and dialog wrappers.
 */
(function () {
  "use strict";

  /* true answer index per type:node — audited against each type's diag.best */
  const TRUTH = {
    "printer:scope": 0, "printer:queue": 0,         // spooler crash → everyone down, jobs vanish
    "vpn:stage": 0, "vpn:reach": 0,                 // certs/IKE → dies in handshake, gateway pings fine
    "dns:split": 0, "dns:scope": 0,                 // bad record → IP works, internal names fail
    "ad:pattern": 0, "ad:follows": 0,               // stored-cred retry → instant re-lock, follows the user
    "malware:behavior": 0, "malware:spread": 0,     // scareware, spreading → isolate first
    "email:split": 1, "email:direction": 0,         // Exchange queue/auth → OWA broken too, can't send
    "bsod:pattern": 0, "bsod:boot": 0,              // same driver every time, crashes during boot
    "plc:link": 1, "plc:segment": 1,                // VLAN/trunk → link up no ping, whole line dropped
    "wifi:scope": 0, "wifi:band": 0,                // coverage/congestion → area-wide, 2.4 GHz dead
    "cert:who": 0, "cert:detail": 0,                // expired cert → every client warns, "expired"
    "disk:what": 0, "disk:rate": 1,                 // logs/temps, slow creep → purge + quotas
    "update:stage": 1, "update:history": 0,         // servicing stack → installs then rolls back, failed before
    "share:scope": 0, "share:layer": 0,             // one SID denied, instant "Access is denied"
    "vlan:scope": 0, "vlan:lease": 1,               // one jack, valid IP from the WRONG range
    "backup:when": 0, "backup:target": 1,           // VSS snapshot fails instantly, target has room
    "slowpc:when": 0, "slowpc:resmon": 0,           // login pile-up, disk at 100%
    "av_hdmi:chain": 0, "av_hdmi:cheap": 0,         // no signal on all inputs, cable swap fixes
    "av_teams:scope": 0, "av_teams:periph": 1,      // signed out (account), peripherals healthy
    "plant_scanner:where": 0, "plant_scanner:base": 0, // roaming drops in aisles, only this unit dead
    "label_printer:reach": 0, "label_printer:queue": 0, // unreachable (DHCP/share), jobs stack
    "hw_replace:facts": 0, "hw_replace:diag": 0,    // 6+ years, disk+battery failing
    "shadow:trace": 1,                              // orphaned/reparented → trace to the root terminal
  };

  window.v718 = { version: "7.18", TRUTH };
})();
