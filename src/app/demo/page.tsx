import Home from '../../features/home/Home'
import { demoHome } from '../../features/demo/data'

export default function Demo() {
  return <Home data={demoHome()} owner={false} source="" demo />
}
