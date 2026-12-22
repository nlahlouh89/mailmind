#!/usr/bin/env python3
"""Read-only: shows which tester records exist across the account's apps, without printing any name or email.
Used to work out why an app does not show in someone's TestFlight. Run after apple_key.py."""
import json, os, sys, urllib.request
import apple_key


def main():
    folder = os.path.join(os.environ["RUNNER_TEMP"], "keys")
    ids = dict(line.strip().split("=", 1) for line in open(os.path.join(folder, "ids.env")) if "=" in line)
    token = apple_key.make_token(ids["KEY_ID"], ids["ISSUER_ID"], os.path.join(folder, "AuthKey.p8"))

    def get(path):
        req = urllib.request.Request("https://api.appstoreconnect.apple.com" + path, headers={"Authorization": "Bearer " + token})
        with urllib.request.urlopen(req, timeout=30) as res:
            return json.load(res)

    users = get("/v1/users?limit=50").get("data", [])
    holder = next((u["attributes"] for u in users if "ACCOUNT_HOLDER" in (u["attributes"].get("roles") or [])), {})
    h_email = (holder.get("username") or "").lower()
    h_name = ((holder.get("firstName") or "") + " " + (holder.get("lastName") or "")).strip().lower()
    print("People on the Apple team: %d" % len(users))
    seen = {}
    for app in get("/v1/apps?limit=50").get("data", []):
        for g in get("/v1/apps/%s/betaGroups?limit=50" % app["id"]).get("data", []):
            ga = g["attributes"]
            testers = get("/v1/betaGroups/%s/betaTesters?limit=200" % g["id"]).get("data", [])
            for t in testers:
                a = t["attributes"]
                email = (a.get("email") or "").lower()
                label = seen.setdefault(email, "person %d" % (len(seen) + 1))
                name = ((a.get("firstName") or "") + " " + (a.get("lastName") or "")).strip().lower()
                print("%s | group '%s' (%s) | %s | same address as account holder: %s | same name as account holder: %s | on the Apple team: %s | state: %s" % (
                    app["attributes"].get("name"), ga.get("name"), "internal" if ga.get("isInternalGroup") else "external", label,
                    "yes" if email == h_email else "no", "yes" if name == h_name else "no",
                    "yes" if any((u["attributes"].get("username") or "").lower() == email for u in users) else "no",
                    a.get("state") or a.get("inviteType")))
            if not testers:
                print("%s | group '%s' (%s) | no testers" % (app["attributes"].get("name"), ga.get("name"), "internal" if ga.get("isInternalGroup") else "external"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
