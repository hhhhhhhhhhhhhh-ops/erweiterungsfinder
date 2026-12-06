export const publicCatalogs = {
  vercel: {label:"Skills.sh · Vercel", url:"https://www.skills.sh/sitemap.xml"},
  official: {label:"OfficialSkills.sh", url:"https://officialskills.sh/sitemap.xml"},
  atlas: {label:"Skill Atlas", url:"https://github.com/wanikua/agent-skills-index/blob/HEAD/index/skills.json"}
};

const safePart = /^[\p{L}\p{N}_.~-]+$/u;
const safeSlug = /^[\p{L}\p{N}_.~()-]+$/u;
export function tidySkillKey(...parts) {
  return parts.length===3&&parts.every((v,i)=>typeof v==="string"&&v.length&&v.length<=120&&(i===2?safeSlug:safePart).test(v)&&v!=="."&&v!=="..")
    ? parts.join("/").toLowerCase() : null;
}
export function hostedSkillLink(key,kind) {
  if(kind==="vercel")return "https://skills.sh/"+key.split("/").map(encodeURIComponent).join("/");
  if(kind==="official")return "https://officialskills.sh/"+key.split("/").map(encodeURIComponent).join("/");
  return publicCatalogs.atlas.url;
}
