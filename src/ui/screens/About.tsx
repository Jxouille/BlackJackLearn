/** « À savoir » : honnêteté mathématique, règles réelles, jeu responsable. */
import { Header } from '../components/common.tsx';

export function About() {
  return (
    <div className="screen">
      <Header title="À savoir" />
      <div className="content prose">
        <h3>Ce que fait (et ne fait pas) la stratégie de base</h3>
        <p>
          La stratégie de base <b>ne fait pas gagner</b>. Elle réduit l’avantage de la maison au minimum : environ <b>0,5 %</b> de ce que
          tu mises (variable selon les règles). Sur 100 € misés en tout, tu perds en moyenne quelques dizaines de centimes, au lieu de 2 à
          5 € pour un joueur « à l’instinct ».
        </p>
        <p>À court terme, le hasard domine : on peut perdre longtemps en jouant parfaitement, et gagner en jouant mal.</p>

        <h3>Le comptage de cartes (plus tard dans l’app)</h3>
        <p>
          Compter peut donner un <b>léger</b> avantage, seulement si : le sabot est distribué à la main avec une bonne pénétration, le
          blackjack est payé 3:2, et tu fais varier tes mises de façon suffisante. Même dans ce cas, la variance est forte.
        </p>
        <p>
          <b>Ce qui annule tout avantage :</b>
        </p>
        <ul>
          <li>
            <b>Blackjack payé 6:5</b> au lieu de 3:2 : coûte environ 1,4 % de plus. À fuir.
          </li>
          <li>
            <b>Machines à mélange continu</b> (fréquentes en France) : les cartes reviennent dans la machine à chaque main, le comptage y est
            inutile.
          </li>
          <li>Mauvaise pénétration (on remélange tôt), double restreint, pas de double après split.</li>
        </ul>

        <h3>En France : pas de carte cachée</h3>
        <p>
          Le croupier prend sa 2e carte après les joueurs. S’il fait blackjack, tu perds en général <b>toutes</b> tes mises (doubles et
          splits compris). C’est pour ça que la stratégie change contre un 10 ou un As.
        </p>
        <p>
          <b>Les règles varient d’un casino à l’autre.</b> Elles sont souvent écrites sur le tapis (« Blackjack paie 3 pour 2 », « Le
          croupier reste sur 17 »). Sinon, demande au croupier : nombre de jeux, double sur quelles mains, double après séparation, ce qui se
          passe en cas de blackjack du croupier. Règle l’app en conséquence (Réglages).
        </p>

        <h3>Bankroll et jeu responsable</h3>
        <ul>
          <li>Fixe ton budget <b>avant</b> d’entrer, et considère-le comme dépensé (le prix d’une soirée).</li>
          <li>Ne rejoue jamais pour « te refaire » : c’est exactement comme ça que le budget explose.</li>
          <li>
            Risque de ruine : avec un petit budget et des mises élevées, même un joueur avec avantage peut tout perdre. Mise petit par
            rapport à ton budget.
          </li>
          <li>Fixe une heure de départ et respecte-la, que tu gagnes ou que tu perdes.</li>
        </ul>
        <p>
          Si le jeu cesse d’être un loisir : <b>Joueurs Info Service</b>, 09 74 75 13 13 (appel non surtaxé, 7j/7), ou
          joueurs-info-service.fr.
        </p>
      </div>
    </div>
  );
}
