import { translateText } from '../services/ollamaService';
async function main() {
    try {
        const res = await translateText('Hello world', 'Português');
        console.log('Resposta:', res);
    }
    catch (err) {
        console.error('Erro ao traduzir:', err.message || err);
    }
}
main();
