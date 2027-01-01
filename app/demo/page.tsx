import Home from '../Home'
import { demoHome } from './data'

export default function Demo() {
  return <Home data={demoHome()} owner={false} source="" demo />
}
