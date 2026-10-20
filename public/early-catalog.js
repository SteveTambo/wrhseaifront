// Start the product image request while the app bundles are loading. The
// marketplace API URL is public build configuration, supplied by Vite in the
// meta tag. Product and store data are still revalidated by the app's queries.
(function () {
  var apiMeta = document.querySelector('meta[name="api-base-url"]');
  var apiBase = apiMeta && apiMeta.content.replace(/\/+$/, "");
  if (!apiBase || !/^https?:\/\//.test(apiBase)) return;

  var productPath = location.pathname.match(/^\/product\/([^/]+)\/?$/);
  var storePath = location.pathname.match(/^\/store\/([^/]+)\/?$/);
  var privateProduct = new URLSearchParams(location.search).has("store");
  if (productPath && !privateProduct) {
    fetchJson(apiBase + "/products/" + encodeURIComponent(productPath[1]))
      .then(function (payload) {
        var product = payload && payload.data;
        if (!product || String(product.id) !== decodeURIComponent(productPath[1]))
          return;
        window.__WRHSE_EARLY_PRODUCT__ = {
          id: String(product.id),
          data: product,
          at: Date.now(),
        };
        preload(product.img, [500, 800, 1200], "(max-width: 800px) calc(100vw - 32px), 45vw", 1000);
      })
      .catch(function () {});
  }

  if (storePath && !privateProduct) {
    var params = new URLSearchParams({
      tenantSlug: decodeURIComponent(storePath[1]),
      pageSize: "24",
      sort: "price:asc",
    });
    fetchJson(apiBase + "/products?" + params.toString())
      .then(function (payload) {
        var products = payload && payload.data;
        if (!Array.isArray(products)) return;
        window.__WRHSE_EARLY_STORE_PRODUCTS__ = {
          tenantSlug: decodeURIComponent(storePath[1]),
          data: products,
          at: Date.now(),
        };
        if (products[0]) preload(products[0].img, [240, 400], "195px", 400);
      })
      .catch(function () {});
  }

  function fetchJson(url) {
    return fetch(url, {
      credentials: "omit",
      headers: { Accept: "application/json" },
    }).then(function (response) {
      if (!response.ok) throw new Error("Product prefetch failed");
      return response.json();
    });
  }

  function cloudinaryUrl(url, width) {
    if (!url) return "";
    var marker = "/upload/";
    var markerAt = url.indexOf(marker);
    if (url.indexOf("res.cloudinary.com") === -1 || markerAt === -1) return url;
    var splitAt = markerAt + marker.length;
    return (
      url.slice(0, splitAt) +
      "w_" +
      width +
      ",q_auto,f_auto/" +
      url.slice(splitAt)
    );
  }

  function preload(url, widths, sizes, fallbackWidth) {
    if (!url) return;
    var link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = cloudinaryUrl(url, fallbackWidth);
    link.setAttribute(
      "imagesrcset",
      widths
        .map(function (width) {
          return cloudinaryUrl(url, width) + " " + width + "w";
        })
        .join(", "),
    );
    link.setAttribute("imagesizes", sizes);
    link.setAttribute("fetchpriority", "high");
    document.head.appendChild(link);
  }
})();
