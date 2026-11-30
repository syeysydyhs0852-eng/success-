/**
 * CodeForge AI — projects.js
 * Prototype, create project, progress, continue files.
 */
(function (global) {
  async function createPrototype(prompt, language, files) {
    return global.CodeForgeAPI.getPrototype({
      prompt,
      language,
      files: Math.min(Number(files) || 2, 2),
      type: "prototype"
    });
  }

  async function createFull(prompt, language, files) {
    return global.CodeForgeAPI.createProject({
      prompt,
      language,
      files: Number(files) || 100,
      type: "full"
    });
  }

  async function getProject(id) {
    return global.CodeForgeAPI.getProject(id);
  }

  async function getMine() {
    return global.CodeForgeAPI.getMyProjects();
  }

  function calcPrice(files) {
    return global.CodeForgeConfig.priceForFiles(files);
  }

  global.CodeForgeProjects = {
    createPrototype,
    createFull,
    getProject,
    getMine,
    calcPrice
  };
})(typeof window !== "undefined" ? window : global);
