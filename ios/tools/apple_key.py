#!/usr/bin/env python3
"""Puts the Apple access key in place for the cloud build and checks that Apple accepts it.

Reads three GitHub secrets from the environment (ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8).
Never prints their values: only whether each one has the right shape, and Apple's yes or no.
"""
import base64, json, os, re, subprocess, sys, textwrap, time, urllib.error, urllib.request

KEY_SHAPE = r"[A-Z0-9]{10}"
ISSUER_SHAPE = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=")


def make_token(key_id, issuer, key_path):
    """A short-lived pass for Apple's App Store Connect service, signed with the key file. None if the key cannot sign."""
    now = int(time.time())
    head = b64(json.dumps({"alg": "ES256", "kid": key_id, "typ": "JWT"}).encode())
    claims = b64(json.dumps({"iss": issuer, "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"}).encode())
    signing_input = head + b"." + claims
    made = subprocess.run(["openssl", "dgst", "-sha256", "-sign", key_path], input=signing_input, capture_output=True)
    if made.returncode != 0:
        return None
    der = made.stdout
    # openssl gives the signature in one format; Apple wants the two numbers side by side.
    i = 2 if der[1] < 0x80 else 2 + (der[1] & 0x7F)
    r_len = der[i + 1]; r = der[i + 2:i + 2 + r_len]
    j = i + 2 + r_len
    s_len = der[j + 1]; s = der[j + 2:j + 2 + s_len]
    sig = int.from_bytes(r, "big").to_bytes(32, "big") + int.from_bytes(s, "big").to_bytes(32, "big")
    return (signing_input + b"." + b64(sig)).decode()


def main():
    folder = os.path.join(os.environ["RUNNER_TEMP"], "keys")
    os.makedirs(folder, exist_ok=True)
    key_id = re.sub(r"\s+", "", os.environ.get("ASC_KEY_ID", "")).upper()
    issuer = re.sub(r"\s+", "", os.environ.get("ASC_ISSUER_ID", "")).lower()
    # If the two were pasted into each other's boxes, put them the right way round.
    if re.fullmatch(ISSUER_SHAPE, key_id.lower()) and re.fullmatch(KEY_SHAPE, issuer.upper()):
        key_id, issuer = issuer.upper(), key_id.lower()
        print("Note: ASC_KEY_ID and ASC_ISSUER_ID were in each other's boxes. Using them the right way round.")
    key_ok = bool(re.fullmatch(KEY_SHAPE, key_id))
    issuer_ok = bool(re.fullmatch(ISSUER_SHAPE, issuer))
    print("ASC_KEY_ID: %d characters, %s" % (len(key_id), "right shape" if key_ok else "WRONG SHAPE (should be 10 capital letters and numbers)"))
    print("ASC_ISSUER_ID: %d characters, %s" % (len(issuer), "right shape" if issuer_ok else "WRONG SHAPE (should be 36 characters: letters a-f, numbers and 4 dashes)"))

    # The key file: works whether it was pasted with its line breaks or as one long line.
    raw = os.environ.get("ASC_KEY_P8", "")
    body = re.sub(r"\s+", "", re.sub(r"-----[A-Z ]+-----", "", raw))
    body_ok = bool(re.fullmatch(r"[A-Za-z0-9+/=]+", body)) and 150 <= len(body) <= 400
    print("ASC_KEY_P8: %d characters of key data, %s" % (len(body), "right shape" if body_ok else "WRONG SHAPE (should be the whole text of the AuthKey file)"))
    key_path = os.path.join(folder, "AuthKey.p8")
    with open(key_path, "w") as f:
        f.write("-----BEGIN PRIVATE KEY-----\n" + "\n".join(textwrap.wrap(body, 64)) + "\n-----END PRIVATE KEY-----\n")
    os.chmod(key_path, 0o600)
    with open(os.path.join(folder, "ids.env"), "w") as f:
        f.write("KEY_ID=%s\nISSUER_ID=%s\n" % (key_id, issuer))
    if not (key_ok and issuer_ok and body_ok):
        print("::error::One of the three Apple secrets has the wrong shape. See the lines above for which one.")
        return 1

    # Ask Apple a harmless question with the key: "which apps can this key see?"
    token = make_token(key_id, issuer, key_path)
    if not token:
        print("::error::The key file could not be read as a private key. ASC_KEY_P8 is probably not the full text of the AuthKey file.")
        return 1
    req = urllib.request.Request("https://api.appstoreconnect.apple.com/v1/apps?limit=200&fields[apps]=name,bundleId", headers={"Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            data = json.load(res)
        apps = [(a["attributes"].get("name"), a["attributes"].get("bundleId")) for a in data.get("data", [])]
        print("Apple accepted the key. Apps it can see: %d" % len(apps))
        want = os.environ.get("APP_BUNDLE_ID", "")
        if want:
            found = [n for n, b in apps if b == want]
            print("App listing for %s: %s" % (want, ("found, named " + found[0]) if found else "NOT created yet"))
        return 0
    except urllib.error.HTTPError as e:
        detail = ""
        try:
            errs = json.load(e).get("errors", [])
            detail = "; ".join("%s: %s" % (x.get("code"), x.get("title")) for x in errs)
        except Exception:
            pass
        print("::error::Apple did not accept the key (answer %d). %s" % (e.code, detail))
        if e.code == 401:
            print("This means the Key ID, the Issuer ID and the key file do not belong together, or the key was removed.")
        return 1
    except Exception as e:
        print("::error::Could not reach Apple to check the key (%s)." % type(e).__name__)
        return 1


if __name__ == "__main__":
    sys.exit(main())
