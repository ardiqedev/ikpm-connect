function doPost(e) {
  const body = e && e.postData ? e.postData.contents : '';

  return jsonResponse_(handleSandboxRequest_(body));
}
