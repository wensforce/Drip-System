import { useNavigate } from 'react-router-dom'
import { createDrip } from '../api/drips'
import DripForm from '../components/drip-form/DripForm'

const CreateDrip = () => {
  const navigate = useNavigate()

  const handleSubmit = async (payload) => {
    const drip = await createDrip(payload)
    navigate(drip?.id ? `/drips/${drip.id}` : '/drips', { replace: true })
  }

  return (
    <DripForm mode="create" onSubmit={handleSubmit} cancelTo="/drips" />
  )
}

export default CreateDrip
