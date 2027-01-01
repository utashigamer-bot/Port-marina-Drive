// Sauvegarde cloud coupée : aucune dépendance externe dans Port Marina Drive.
// API complète attendue par src/ui/ui.js, mais tout est local et inactif.
export function createCloudSave(){
  return {
    start(){}, code(){ return ''; }, status(){ return { state:'off' }; },
    enable(){}, async remove(){ return false; },
    async restore(){ return { ok:false, why:'none' }; }, async erase(){}, onChange(){}
  };
}
