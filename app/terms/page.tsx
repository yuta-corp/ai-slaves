import Link from "next/link"

// The terms of use of the platform. Public: readable without an account, and
// linked from the sign-in and sign-up pages. The fields the company has to
// confirm are marked « à compléter ».

function ToFill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-md bg-[var(--warning-soft)] px-1.5 py-0.5 text-[13px] font-medium text-[var(--warning)]">
      {children}
    </span>
  )
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="scroll-mt-24" id={id}>
      <h2 className="font-display text-[19px]/7 font-semibold tracking-[-0.02em]">
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-3 text-[14.5px]/6.5 text-muted-foreground">
        {children}
      </div>
    </section>
  )
}

export const metadata = {
  title: "Conditions générales d'utilisation — AI Slaves",
  description:
    "Les conditions générales d'utilisation de la plateforme AI Slaves, l'espace de travail IA de Yuta Corporation.",
}

export default function TermsPage() {
  return (
    <main className="min-h-svh bg-background text-foreground" lang="fr">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
        <Link
          className="inline-flex items-center gap-2 rounded-lg text-[13px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          href="/"
        >
          <span aria-hidden>←</span> AI Slaves
        </Link>

        <header className="mt-8 border-b border-border pb-8">
          <p className="text-[11px]/4 font-semibold tracking-[0.09em] text-muted-foreground uppercase">
            Yuta Corporation
          </p>
          <h1 className="mt-2 font-display text-[32px]/[38px] font-semibold tracking-[-0.035em] text-balance sm:text-[38px]/[44px]">
            Conditions générales d&apos;utilisation
          </h1>
          <p className="mt-3 text-[13.5px]/5.5 text-muted-foreground">
            Plateforme{" "}
            <strong className="font-medium text-foreground">AI Slaves</strong> —
            l&apos;espace de travail IA de Yuta Corporation. Dernière mise à
            jour : <ToFill>[date]</ToFill>.
          </p>
        </header>

        <div className="mt-10 flex flex-col gap-10">
          <Section id="objet" title="1. Objet">
            <p>
              Les présentes conditions générales d&apos;utilisation (les «
              Conditions ») régissent l&apos;accès et l&apos;utilisation de la
              plateforme AI Slaves, éditée par Yuta Corporation. AI Slaves est
              un espace de travail qui centralise les usages IA de
              l&apos;entreprise : un assistant conversationnel, des agents
              capables d&apos;agir dans des outils connectés, et une interface
              générant des réponses interactives.
            </p>
            <p>
              L&apos;utilisation de la plateforme implique l&apos;acceptation
              pleine et entière des présentes Conditions.
            </p>
          </Section>

          <Section id="editeur" title="2. Éditeur">
            <p>La plateforme AI Slaves est éditée par Yuta Corporation.</p>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              <li>
                Siège social : <ToFill>[adresse du siège]</ToFill>
              </li>
              <li>
                Identification :{" "}
                <ToFill>
                  [forme sociale, capital, numéro d&apos;immatriculation]
                </ToFill>
              </li>
              <li>
                Contact :{" "}
                <a
                  className="text-primary underline-offset-4 hover:underline"
                  href="mailto:contact@yuta-corp.mg"
                >
                  contact@yuta-corp.mg
                </a>
              </li>
            </ul>
          </Section>

          <Section id="acces" title="3. Accès et compte">
            <p>
              L&apos;inscription est ouverte à toute personne qui le souhaite ;
              l&apos;accès effectif à la plateforme reste soumis à
              l&apos;attribution d&apos;un rôle par un administrateur. Les rôles
              sont : <em>en attente</em> (PENDING), <em>membre</em> (EMPLOYEE)
              et <em>administrateur</em> (ADMIN).
            </p>
            <p>
              Le membre est responsable de la confidentialité de ses
              identifiants et de toute activité réalisée depuis son compte. Un
              compte ne peut être cédé. L&apos;éditeur peut suspendre ou
              supprimer un compte en cas de violation des présentes Conditions.
            </p>
          </Section>

          <Section id="service" title="4. Description du service">
            <p>
              AI Slaves fournit un assistant IA conversationnel, ainsi
              qu&apos;un module d&apos;agents pouvant exécuter des actions
              réelles dans des outils connectés par le membre (par exemple
              Gmail, Google Drive, GitHub, Vercel, Neon ou la prospection),
              ainsi qu&apos;une interaction vocale. Les réponses de
              l&apos;assistant peuvent être présentées sous forme
              d&apos;interfaces interactives générées (textes, tableaux,
              formulaires, graphiques).
            </p>
            <p>
              Le service repose sur des fournisseurs tiers (modèles
              d&apos;intelligence artificielle, hébergement, voix).
              L&apos;éditeur peut faire évoluer, suspendre ou modifier le
              service, dans l&apos;intérêt de la sécurité et de la qualité.
            </p>
          </Section>

          <Section id="usages" title="5. Usages interdits">
            <p>Le membre s&apos;engage à ne pas :</p>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              <li>
                utiliser la plateforme pour un contenu ou une activité illicite,
                frauduleuse ou portant atteinte aux droits de tiers ;
              </li>
              <li>
                tenter de compromettre la sécurité de la plateforme,
                d&apos;accéder sans autorisation à des données, ou de contourner
                les contrôles d&apos;accès ;
              </li>
              <li>
                soumettre des instructions visant à divulguer des données
                confidentielles ou à détourner le comportement d&apos;un agent ;
              </li>
              <li>
                surcharger le service ou en faire un usage hors du cadre de
                l&apos;entreprise.
              </li>
            </ul>
          </Section>

          <Section id="ia" title="6. Contenus générés par l'IA">
            <p>
              Les réponses de l&apos;assistant sont générées par une
              intelligence artificielle. Elles peuvent être inexactes,
              incomplètes ou trompeuses. Elles ne constituent pas un conseil
              professionnel (juridique, médical, financier ou autre).
            </p>
            <p>
              Le membre reste seul responsable des décisions prises et des
              actions exécutées sur la base des réponses de l&apos;IA. Toute
              action modifiant des données ou envoyant un message attend sa
              confirmation explicite. Une relecture humaine est requise avant
              tout usage important d&apos;un contenu généré.
            </p>
          </Section>

          <Section id="donnees" title="7. Données personnelles">
            <p>
              La plateforme traite les données nécessaires à son fonctionnement
              : informations du compte, conversations et messages, journaux
              d&apos;audit des actions, et connexions aux outils tiers. Les
              jetons d&apos;accès aux connecteurs (par exemple Google) sont
              chiffrés côté serveur et ne sont jamais transmis au navigateur.
            </p>
            <p>
              Le membre dispose de droits d&apos;accès, de rectification,
              d&apos;opposition et de suppression sur ses données, en écrivant à{" "}
              <a
                className="text-primary underline-offset-4 hover:underline"
                href="mailto:contact@yuta-corp.mg"
              >
                contact@yuta-corp.mg
              </a>
              . La suppression du compte efface ses données dans les conditions
              décrites à l&apos;article 11.{" "}
              <ToFill>
                [compléter selon la réglementation applicable : bases légales,
                sous-traitants, durées de conservation]
              </ToFill>
            </p>
          </Section>

          <Section id="tiers" title="8. Connecteurs et services tiers">
            <p>
              Les connecteurs (Gmail, Google Drive, GitHub, Vercel, Neon, etc.)
              reposent sur des services tiers soumis à leurs propres conditions
              et politiques de confidentialité. L&apos;éditeur n&apos;est pas
              responsable de leur fonctionnement, de leur disponibilité ou de
              leurs contenus. L&apos;activation d&apos;un connecteur
              s&apos;effectue avec l&apos;autorisation du membre, qui peut la
              retirer à tout moment.
            </p>
          </Section>

          <Section id="propriete" title="9. Propriété intellectuelle">
            <p>
              La plateforme, ses logiciels, son interface et sa marque
              appartiennent à Yuta Corporation ou à ses concédants de licence.
              Le membre conserve ses droits sur les contenus qu&apos;il soumet.
              Les contenus générés par l&apos;IA à partir des instructions du
              membre peuvent être réutilisés par ce dernier, sous réserve des
              droits de tiers et des présentes Conditions.
            </p>
          </Section>

          <Section id="responsabilite" title="10. Responsabilité">
            <p>
              La plateforme est fournie « en l&apos;état », sans garantie quant
              à un résultat particulier, à son absence d&apos;erreur ou à une
              disponibilité ininterrompue. Dans les limites autorisées par la
              loi, la responsabilité de l&apos;éditeur ne peut être engagée pour
              les dommages indirects, la perte de données ou les décisions
              fondées sur des contenus générés par l&apos;IA.
            </p>
          </Section>

          <Section id="resiliation" title="11. Résiliation et suppression">
            <p>
              Le membre peut cesser d&apos;utiliser la plateforme et demander la
              suppression de son compte à tout moment. L&apos;éditeur peut
              suspendre ou résilier l&apos;accès en cas de violation des
              présentes Conditions, avec ou sans préavis selon la gravité. La
              suppression d&apos;un compte efface les données associées, sous
              réserve des obligations légales de conservation.
            </p>
          </Section>

          <Section id="droit" title="12. Droit applicable">
            <p>
              Les présentes Conditions sont soumises au{" "}
              <ToFill>[droit applicable / juridiction compétente]</ToFill>. En
              cas de litige, les parties recherchent d&apos;abord une solution
              amiable.
            </p>
          </Section>

          <Section id="contact" title="13. Contact">
            <p>
              Pour toute question relative aux présentes Conditions :{" "}
              <a
                className="text-primary underline-offset-4 hover:underline"
                href="mailto:contact@yuta-corp.mg"
              >
                contact@yuta-corp.mg
              </a>
            </p>
          </Section>
        </div>

        <p className="mt-12 border-t border-border pt-6 text-xs text-muted-foreground">
          <ToFill>
            [Document à valider par un conseil juridique avant mise en
            production]
          </ToFill>
        </p>
      </div>
    </main>
  )
}
