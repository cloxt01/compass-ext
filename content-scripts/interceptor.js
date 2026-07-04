// content-scripts/interceptor.js
// Jalan di MAIN world - override fetch buat baca response body oauth/token

(function () {
    const TARGET_PATTERN = "login.seek.com/oauth/token";
    const originalFetch = window.fetch;

    window.fetch = async function (...args) {
        const response = await originalFetch.apply(this, args);

        const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";

        if (url.includes(TARGET_PATTERN)) {
            // Clone response biar body-nya masih bisa dibaca ulang sama halaman aslinya
            // (response body cuma bisa dibaca sekali, clone() bikin copy independen)
            response
                .clone()
                .json()
                .then((data) => {
                    window.postMessage(
                        {
                            source: "compass-token-interceptor",
                            provider: "jobstreet",
                            payload: data,
                        },
                        "*"
                    );
                })
                .catch(() => {
                    // Response bukan JSON atau gagal parse, abaikan diam-diam
                });
        }

        return response;
    };

    // Jaga-jaga kalau JobStreet pakai XMLHttpRequest, bukan fetch
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
        this._interceptedUrl = url;
        return originalXHROpen.call(this, method, url, ...rest);
    };

    XMLHttpRequest.prototype.send = function (...args) {
        this.addEventListener("load", function () {
            if (this._interceptedUrl && this._interceptedUrl.includes(TARGET_PATTERN)) {
                try {
                    const data = JSON.parse(this.responseText);
                    window.postMessage(
                        {
                            source: "compass-token-interceptor",
                            provider: "jobstreet",
                            payload: data,
                        },
                        "*"
                    );
                } catch {
                    // bukan JSON, abaikan
                }
            }
        });
        return originalXHRSend.apply(this, args);
    };
})();