#!/usr/bin/env python3
"""Makes an internal TestFlight tester group for the app and adds the account holder to it. Run after apple_key.py.

Internal testers get new builds straight away, with no Apple review. Names and emails are never printed."""
import json, os, sys, urllib.error, urllib.parse, urllib.request
import apple_key


def main():
    folder = os.path.join(os.environ["RUNNER_TEMP"], "keys")
    ids = dict(line.strip().split("=", 1) for line in open(os.path.join(folder, "ids.env")) if "=" in line)
    token = apple_key.make_token(ids["KEY_ID"], ids["ISSUER_ID"], os.path.join(folder, "AuthKey.p8"))

    def call(method, path, body=None):
        req = urllib.request.Request("https://api.appstoreconnect.apple.com" + path, method=method,
                                     data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                raw = res.read()
            return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            try:
                errs = json.load(e).get("errors", [])
                detail = "; ".join("%s: %s" % (x.get("code"), x.get("title")) for x in errs)
            except Exception:
                detail = ""
            raise RuntimeError("Apple answered %d to %s %s. %s" % (e.code, method, path.split("?")[0], detail))

    bundle, group_name = os.environ["APP_BUNDLE_ID"], os.environ.get("GROUP_NAME", "Team")
    apps = call("GET", "/v1/apps?filter[bundleId]=" + urllib.parse.quote(bundle)).get("data", [])
    if not apps:
        print("::error::No app listing for " + bundle)
        return 1
    app_id = apps[0]["id"]

    groups = call("GET", "/v1/apps/%s/betaGroups?limit=50" % app_id).get("data", [])
    group = next((g for g in groups if g["attributes"].get("name") == group_name and g["attributes"].get("isInternalGroup")), None)
    if group:
        print("Tester group \"%s\": already there" % group_name)
    else:
        group = call("POST", "/v1/betaGroups", {"data": {"type": "betaGroups",
            "attributes": {"name": group_name, "isInternalGroup": True, "hasAccessToAllBuilds": True},
            "relationships": {"app": {"data": {"type": "apps", "id": app_id}}}}})["data"]
        print("Tester group \"%s\": created (internal, gets every build)" % group_name)

    holders = call("GET", "/v1/users?filter[roles]=ACCOUNT_HOLDER&limit=5").get("data", [])
    if not holders:
        print("::error::Could not find the account holder to add as a tester.")
        return 1
    who = holders[0]["attributes"]
    email = who.get("username") or who.get("email") or ""
    testers = call("GET", "/v1/betaTesters?filter[email]=" + urllib.parse.quote(email) + "&limit=5").get("data", [])
    added = False
    for t in testers:
        try:
            call("POST", "/v1/betaGroups/%s/relationships/betaTesters" % group["id"], {"data": [{"type": "betaTesters", "id": t["id"]}]})
            added = True
            print("Account holder: added to the group (an invite email goes to their Apple ID address)")
            break
        except RuntimeError as e:
            print("Adding the existing tester record did not work: " + str(e))
    if not added:
        try:
            call("POST", "/v1/betaTesters", {"data": {"type": "betaTesters",
                "attributes": {"email": email, "firstName": who.get("firstName"), "lastName": who.get("lastName")},
                "relationships": {"betaGroups": {"data": [{"type": "betaGroups", "id": group["id"]}]}}}})
            print("Account holder: added to the group as a tester (an invite email goes to their Apple ID address)")
        except RuntimeError as e:
            print("Adding by email did not work either: " + str(e))
    count = len(call("GET", "/v1/betaGroups/%s/betaTesters?limit=200&fields[betaTesters]=inviteType" % group["id"]).get("data", []))
    print("Testers now in \"%s\": %d" % (group_name, count))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except RuntimeError as e:
        print("::error::" + str(e))
        sys.exit(1)
