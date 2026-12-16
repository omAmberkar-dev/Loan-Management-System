import logo from '../../assets/fs-logo.png';

/* The brand mark, centred at the top of the sign-in card. Plain on purpose: no motion, no decoration. */
export default function AuthEmblem() {
  return <img src={logo} alt="Fourth Signal" className="mx-auto h-12 w-auto" />;
}
