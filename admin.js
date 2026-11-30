/**
 * CodeForge AI — admin.js
 * Hidden admin panel logic.
 */
(function (global) {
  async function requireAdmin() {
    const user = await global.CodeForgeAPI.getUser();
    if (!user || !user.data || !user.data.isAdmin) {
      throw new Error("Access Denied — Admin only");
    }
    return user.data;
  }

  async function getUsers() {
    return global.CodeForgeAPI.adminGet("/users");
  }
  async function getPayments() {
    return global.CodeForgeAPI.adminGet("/payments");
  }
  async function getProjects() {
    return global.CodeForgeAPI.adminGet("/projects");
  }
  async function getFeedback() {
    return global.CodeForgeAPI.adminGet("/feedback");
  }
  async function getDevices() {
    return global.CodeForgeAPI.adminGet("/devices");
  }
  async function getWaitlist() {
    return global.CodeForgeAPI.adminGet("/waitlist");
  }
  async function getActivity() {
    return global.CodeForgeAPI.adminGet("/activity");
  }
  async function updateConfig(patch) {
    return global.CodeForgeAPI.adminPost("/config", patch);
  }
  async function setMaintenance(on) {
    return global.CodeForgeAPI.adminPost("/maintenance", { maintenance: !!on });
  }
  async function testConnections() {
    return global.CodeForgeAPI.adminGet("/test-connections");
  }
  async function exportCSV(type) {
    return global.CodeForgeAPI.adminGet("/export/" + type);
  }

  global.CodeForgeAdmin = {
    requireAdmin,
    getUsers,
    getPayments,
    getProjects,
    getFeedback,
    getDevices,
    getWaitlist,
    getActivity,
    updateConfig,
    setMaintenance,
    testConnections,
    exportCSV
  };
})(typeof window !== "undefined" ? window : global);
