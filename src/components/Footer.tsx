import { INTEGRATIONS_CONFIG } from '../config/integrations';

export function Footer() {
  return (
    <footer className="bg-[#040811] text-slate-300 border-t border-slate-800/80 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 sm:gap-6 pb-5 sm:pb-8 border-b border-slate-800/80">
          <div>
            <a href="#topo" aria-label="Cruzeiro do Sul Virtual - Início" className="inline-block">
              <img
                src="/assets/aistudio/cruzeiro_do_sul_virtual_branco_amarelo__1__c2343195.png"
                alt="Cruzeiro do Sul Virtual"
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </a>
            <p className="text-xs text-slate-400 mt-2 max-w-md">
              Polo parceiro oficial Eduit · Orientação e comparação de graduações EAD e
              semipresenciais.
            </p>
          </div>

          <nav aria-label="Links do rodapé" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <a href="#comparador" className="hover:text-[#fac800] transition-colors">
              Comparar cursos
            </a>
            <a href="#encontre-seu-curso" className="hover:text-[#fac800] transition-colors">
              Encontre seu curso
            </a>
            <a href="#contato-consultor" className="hover:text-[#fac800] transition-colors">
              Falar com consultor
            </a>
            <a
              href={INTEGRATIONS_CONFIG.officialSiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#fac800] transition-colors"
            >
              Portal Eduit
            </a>
          </nav>
        </div>

        <div className="pt-4 sm:pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} Eduit Freguesia Serviços de Apoio à Educação Ltda · Polo
            parceiro Cruzeiro do Sul Virtual.
          </p>
        </div>
      </div>
    </footer>
  );
}
