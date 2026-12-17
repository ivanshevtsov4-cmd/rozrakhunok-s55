"""Local defense console. Only fixed public paths on the loopback interface."""
from http.client import HTTPConnection, HTTPException
from flask import Flask, render_template, jsonify

app = Flask(__name__, static_folder=None)
app.config["TRUSTED_HOSTS"] = ["127.0.0.1", "localhost"]
PAGES = [("Портал", "/", "Розрахунок+"), ("Каталог", "/items", "Каталог"),
         ("Вхід", "/login", "password"), ("Відомість С5", "/course", "course-ledger")]

def probe(path, marker):
    connection = HTTPConnection("127.0.0.1", 80, timeout=3)
    try:
        connection.request("GET", path, headers={"Host": "rozrakhunok-plus.test"})
        response = connection.getresponse()
        return response.status == 200 and marker.encode() in response.read(250000)
    except (OSError, HTTPException):
        return False
    finally:
        connection.close()

def checks():
    return [{"title": title, "path": path, "ok": probe(path, marker)}
            for title, path, marker in PAGES]

@app.get("/")
def index():
    return render_template("index.html", rows=checks())

@app.get("/health")
def health():
    rows = checks()
    ready = all(item["ok"] for item in rows)
    return jsonify(ready=ready, pages=rows), 200 if ready else 503

if __name__ == "__main__":
    import sys
    if "--check" in sys.argv:
        with app.test_client() as client:
            page = client.get("/")
            status = client.get("/health")
            print(status.json)
            assert page.status_code == 200 and status.status_code == 200
            assert client.post("/health").status_code == 405
            assert client.get("/.env").status_code == 404
    else:
        from waitress import serve
        print("http://127.0.0.1:5055", flush=True)
        serve(app, host="127.0.0.1", port=5055, threads=3)
