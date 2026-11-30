/**
 * CodeForge AI — payments.js
 * Live Paystack integration.
 */
(function (global) {
  function loadPaystackScript() {
    return new Promise((resolve, reject) => {
      if (window.PaystackPop) return resolve();
      const s = document.createElement("script");
      s.src = "https://js.paystack.co/v1/inline.js";
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function pay({ email, amount, projectId, metadata }) {
    const cfg = global.CodeForgeConfig.get();
    const publicKey = cfg.paystackPublicKey;
    if (!publicKey || publicKey.includes("REPLACE")) {
      throw new Error("Paystack public key not configured. Set it in config.json / Railway.");
    }
    await loadPaystackScript();

    return new Promise((resolve, reject) => {
      const handler = window.PaystackPop.setup({
        key: publicKey,
        email: email,
        amount: Math.round(amount * 100), // kobo
        currency: "NGN",
        ref: "CF_" + projectId + "_" + Date.now(),
        metadata: Object.assign({ projectId }, metadata || {}),
        callback: function (response) {
          global.CodeForgeAPI.verifyPayment(response.reference, projectId)
            .then(resolve)
            .catch(reject);
        },
        onClose: function () {
          reject(new Error("Payment closed"));
        }
      });
      handler.openIframe();
    });
  }

  global.CodeForgePayments = { pay };
})(typeof window !== "undefined" ? window : global);
