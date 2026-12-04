import { Navigate, useLocation } from 'react-router-dom'
import { routes } from '../routing/routes.ts'

export default function EducationAlias() {
    const { search, hash } = useLocation()
    return <Navigate to={{ pathname: routes.education, search, hash }} replace />
}
