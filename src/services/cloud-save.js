// Sauvegarde cloud coupée : aucune dépendance externe dans Port Marina Drive.
export function createCloudSave(){ return { start(){}, code:null, state:'off', async restore(){return false;}, async erase(){}, onChange(){} }; }
