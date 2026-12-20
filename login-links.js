// Keep previously shared section links working after moving the guide.
if (["#guide", "#apply"].includes(location.hash)) {
  location.replace("guide.html" + location.hash);
} else {
  const oldLink = document.querySelector('.gate a[href="./lab/"]');
  if (oldLink) oldLink.replaceWith(document.getElementById("login-links"));
}
