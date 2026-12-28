/* Rental Era Ctown — frontend API configuration
 *
 * window.API_BASE_URL is the base URL of the backend API server.
 * - Empty string ("") = the API lives on the same origin as the frontend
 *   (this is the local-development default and also works when the backend
 *   serves the frontend, e.g. Render).
 * - After deploy, set this to your Render API URL, e.g.
 *     window.API_BASE_URL = "https://rental-era-ctown-backend.onrender.com";
 *   The frontend code prepends this to every /api/... call, so no
 *   hardcoded localhost / port is needed anywhere.
 */
window.API_BASE_URL = "https://rental-era-ctown-backend.onrender.com";
