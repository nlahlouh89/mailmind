#!/usr/bin/env python3
"""Asks Apple where the app's builds stand in TestFlight. Reads only; changes nothing. Run after apple_key.py."""
import json, os, sys, urllib.parse, urllib.request
import apple_key


def main():
    folder = os.path.join(os.environ["RUNNER_TEMP"], "keys")
    ids = dict(line.strip().split("=", 1) for line in open(os.path.join(folder, "ids.env")) if "=" in line)
    token = apple_key.make_token(ids["KEY_ID"], ids["ISSUER_ID"], os.path.join(folder, "AuthKey.p8"))

    def get(path):
        req = urllib.request.Request("https://api.appstoreconnect.apple.com" + path, headers={"Authorization": "Bearer " + token})
        with urllib.request.urlopen(req, timeout=30) as res:
            return json.load(res)

    bundle = os.environ["APP_BUNDLE_ID"]
    apps = get("/v1/apps?filter[bundleId]=" + urllib.parse.quote(bundle)).get("data", [])
    if not apps:
        print("No app listing for", bundle)
        return 1
    app = apps[0]
    print("App listing:", app["attributes"].get("name"))
    builds = get("/v1/builds?filter[app]=%s&sort=-uploadedDate&limit=10&include=preReleaseVersion,buildBetaDetail" % app["id"])
    extra = {(x["type"], x["id"]): x.get("attributes", {}) for x in builds.get("included", [])}
    if not builds.get("data"):
        print("Builds: none listed yet. Apple may still be receiving the upload.")
    for b in builds.get("data", []):
        a = b["attributes"]
        rel = b.get("relationships", {})
        ver = extra.get(("preReleaseVersions", (rel.get("preReleaseVersion", {}).get("data") or {}).get("id")), {}).get("version", "?")
        beta = extra.get(("buildBetaDetails", (rel.get("buildBetaDetail", {}).get("data") or {}).get("id")), {})
        print("Build %s (%s): processing=%s | uploaded %s | expired=%s | internal testing=%s | external testing=%s" % (
            ver, a.get("version"), a.get("processingState"), str(a.get("uploadedDate", ""))[:16], a.get("expired"),
            beta.get("internalBuildState", "?"), beta.get("externalBuildState", "?")))
    groups = get("/v1/apps/%s/betaGroups?limit=50" % app["id"]).get("data", [])
    if not groups:
        print("Tester groups: none yet")
    for g in groups:
        a = g["attributes"]
        try:
            n = get("/v1/betaGroups/%s/betaTesters?limit=200&fields[betaTesters]=inviteType" % g["id"])
            count = len(n.get("data", []))
        except Exception:
            count = "?"
        print("Tester group: %s (%s) with %s tester(s)" % (a.get("name"), "internal" if a.get("isInternalGroup") else "external", count))
    return 0


if __name__ == "__main__":
    sys.exit(main())
