// Generado por `npm run api:generate` desde api/nexgate-v1.openapi.json. No editar a mano.
/* eslint-disable */
export interface paths {
    "/api/v1/access-points/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Obtener un punto de acceso
         * @description Un punto fuera del alcance responde igual que uno inexistente (404).
         */
        get: operations["getAccessPoint"];
        /**
         * Modificar un punto de acceso
         * @description Cambia todos sus atributos salvo la propiedad.
         */
        put: operations["updateAccessPoint"];
        post?: never;
        /** Eliminar un punto de acceso */
        delete: operations["deleteAccessPoint"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/access-points/{id}/policy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Obtener la política compilada de un punto de acceso
         * @description Formato v2: zona horaria, desplazamientos UTC, ventanas, credenciales (HMAC con la clave de la propiedad, si es un documento y los PIN de su sujeto), entradas y hash del contenido. Las credenciales suspendidas no se incluyen.
         */
        get: operations["getAccessPointPolicy"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/access-points/{id}/simulations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Simular una pasada por un punto de acceso
         * @description Compila la política vigente y decide con la credencial presentada en el instante indicado (ahora, si no se indica). Un documento tipeado (DNI argentino) necesita el PIN de su persona. Motivos: allowed, credential_invalid, explicit_deny, no_permission o pin_required.
         */
        post: operations["simulateAccess"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/operations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar el registro de operaciones
         * @description De la más reciente a la más antigua, con filtros opcionales por usuario, propiedad, tipo de elemento, acción y rango [from, to). Con audit.read de organización se ven las de todos; si no, solo las del llamador (ownOnly). Páginas de hasta 200 (50 por defecto); nextCursor pide la siguiente.
         */
        get: operations["listOperations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/retention": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ver la retención del registro de operaciones
         * @description Días que se conserva el registro de operaciones de la organización (365 por defecto).
         */
        get: operations["getAuditRetention"];
        /**
         * Cambiar la retención del registro de operaciones
         * @description Entre 30 y 3650 días. Lo vencido se borra en la purga diaria.
         */
        put: operations["updateAuditRetention"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cerrar sesión
         * @description Revoca la sesión del token de renovación (del cuerpo o, sin él, de la cookie nexgate_refresh) y borra la cookie. Responde igual aunque el token no exista o ya esté revocado.
         */
        post: operations["signOut"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Renovar los tokens o cambiar de organización activa
         * @description Rota el token de renovación: el usado deja de valer y reutilizarlo revoca la sesión entera. Con organizationId cambia la organización activa. Sin refreshToken en el cuerpo usa la cookie nexgate_refresh, la reemplaza por la nueva y responde refreshToken nulo.
         */
        post: operations["refreshToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/token": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Iniciar sesión
         * @description Valida correo y contraseña y emite el token de acceso y el de renovación. Con una sola membresía la organización queda elegida; con varias, se elige con organizationId. Con refreshTokenInCookie el token de renovación viaja solo en la cookie httpOnly nexgate_refresh y refreshToken es nulo. Credenciales inválidas, cuenta inexistente y cuenta deshabilitada responden igual (401 invalid_credentials).
         */
        post: operations["signIn"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/credentials/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener una credencial */
        get: operations["getCredential"];
        /**
         * Modificar la vigencia de una credencial
         * @description El documento se toma de la ficha de la persona y no se modifica a mano (400).
         */
        put: operations["updateCredential"];
        post?: never;
        /**
         * Eliminar una credencial
         * @description El documento se elimina solo al desvincular o eliminar a la persona (400 si se intenta a mano).
         */
        delete: operations["deleteCredential"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/credentials/{id}/suspension": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Suspender o habilitar una credencial
         * @description Una credencial suspendida no entra en ninguna política. Vale también para el documento (por ejemplo, si se perdió); la suspensión sigue aunque cambie el documento de la ficha.
         */
        put: operations["setCredentialSuspension"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/device/claim": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reclamar un dispositivo
         * @description Con el código de reclamo y una solicitud de certificado PKCS#10 (PEM, clave P-256). Devuelve el certificado de cliente, el de la autoridad, la clave HMAC de la propiedad (base64) y la clave pública que verifica las políticas. Un código inexistente, usado o vencido responde 400 invalid_claim.
         */
        post: operations["claimDevice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/device/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Enviar eventos de acceso
         * @description Lote de 1 a 100 eventos con el identificador que generó el dispositivo (un reenvío no duplica), el instante en que ocurrieron (también los encolados sin conexión), el punto, el hash de la credencial si la leyó, la decisión, el motivo y la versión de política. Se valida el lote entero antes de guardar.
         */
        post: operations["sendDeviceEvents"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/device/heartbeat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Latido del dispositivo
         * @description Registra el último contacto y las versiones de firmware y de política. Responde la versión de política vigente, la hora del servidor (UTC) y cada cuántos segundos volver a latir.
         */
        post: operations["deviceHeartbeat"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/device/policy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Descargar la política del dispositivo
         * @description Paquete con la política v1 de cada punto que controla el dispositivo y una versión que solo avanza cuando cambia el contenido (encabezado ETag). Con If-None-Match y la versión vigente responde 304. La firma ECDSA P-256 (IEEE P1363, base64url) de los bytes exactos del cuerpo viaja en X-Nexgate-Signature.
         */
        get: operations["getDevicePolicy"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/devices/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener un dispositivo */
        get: operations["getDevice"];
        /** Cambiar el nombre de un dispositivo */
        put: operations["updateDevice"];
        post?: never;
        /**
         * Eliminar un dispositivo
         * @description Su certificado deja de valer y sus puntos quedan libres. Sus eventos se conservan.
         */
        delete: operations["deleteDevice"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/devices/{id}/access-points": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Asignar los puntos de acceso que controla un dispositivo
         * @description Reemplaza el conjunto: puntos de la propiedad del dispositivo que no controle otro dispositivo (409 access_point_assigned).
         */
        put: operations["assignDeviceAccessPoints"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/devices/{id}/claim-code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Emitir un nuevo código de reclamo
         * @description El dispositivo vuelve a pendiente y su certificado anterior deja de valer. El código solo aparece en esta respuesta.
         */
        post: operations["issueDeviceClaimCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/devices/{id}/revocation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Revocar un dispositivo
         * @description Su certificado deja de valer en la solicitud siguiente. Conserva sus puntos y se puede volver a reclamar con un código nuevo.
         */
        post: operations["revokeDevice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/grants/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener un otorgamiento */
        get: operations["getGrant"];
        put?: never;
        post?: never;
        /**
         * Eliminar un otorgamiento
         * @description Los otorgamientos no se modifican: se eliminan y se crea otro.
         */
        delete: operations["deleteGrant"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener una ocupación */
        get: operations["getGroup"];
        put?: never;
        post?: never;
        /**
         * Eliminar una ocupación
         * @description Para las ocupaciones sin espacio de antes de D-47: solo sin integrantes aparte del titular, espacios ocupados ni delegaciones (409 unit_in_use). Las demás se eliminan quitándoles su último espacio.
         */
        delete: operations["deleteGroup"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/delegations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Delegar la gestión de la ocupación
         * @description El titular o el co-titular (grantedBy) delegan la gestión de los permisos de la ocupación en un integrante, con vigencia opcional (D-42). Los delegados gestionan, pero no ven los permisos de toda la ocupación.
         */
        post: operations["addGroupDelegation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/delegations/{delegationId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revocar una delegación */
        delete: operations["revokeGroupDelegation"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/grants": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Permisos de toda la ocupación
         * @description Los otorgamientos de todos los integrantes, manuales y de origen occupancy, cada uno con su integrante.
         */
        get: operations["listGroupGrants"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/holder": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Pasar la titularidad
         * @description El integrante indicado pasa a ser el titular y el titular anterior queda como integrante, en una sola operación.
         */
        put: operations["transferGroupHolder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/managers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Quién gestiona la ocupación
         * @description Gestionan el titular, el co-titular y los delegados vigentes; ven los permisos de toda la ocupación solo el titular y el co-titular (D-42).
         */
        get: operations["getGroupManagers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sumar un integrante
         * @description Integrante o co-titular (uno solo por ocupación, 409 co_holder_taken), con vigencia opcional. Recibe el acceso a los espacios ocupados.
         */
        post: operations["addGroupMember"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/members/{membershipId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Quitar un integrante
         * @description Pierde el acceso que le daba la ocupación. Al titular no se lo quita: antes se pasa la titularidad (409 holder_required).
         */
        delete: operations["removeGroupMember"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/members/{membershipId}/role": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Cambiar el rol de un integrante
         * @description Entre integrante y co-titular. El titular se cambia pasando la titularidad.
         */
        put: operations["changeGroupMemberRole"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/occupancies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ocupar un espacio
         * @description Un espacio de la misma propiedad que no sea común ni la raíz (el departamento, la cochera, el lote), con vigencia opcional. Un espacio puede tener varias ocupaciones. Los integrantes reciben un permiso de origen occupancy a ese espacio.
         */
        post: operations["addGroupOccupancy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/groups/{id}/occupancies/{occupancyId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Liberar un espacio
         * @description Si es el último espacio de la ocupación, la elimina con sus integrantes y delegaciones y responde 204 (D-47); si tiene reservas, 409 unit_in_use.
         */
        delete: operations["removeGroupOccupancy"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Invitar a una persona a la organización activa
         * @description Crea una invitación con rol y alcance. La respuesta es la misma tenga o no cuenta la persona invitada. Mientras no haya envío de correos, el token de la invitación se devuelve a quien invita.
         */
        post: operations["createInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invitations/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Aceptar una invitación
         * @description Sin cuenta, la crea con la contraseña indicada. Con cuenta existente, exige el token de acceso de esa cuenta (401 si no viene). Después hay que iniciar sesión para obtener tokens con la organización.
         */
        post: operations["acceptInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Usuario actual y sus organizaciones
         * @description Devuelve la cuenta, la organización activa y las organizaciones donde el usuario es miembro, para el selector.
         */
        get: operations["getCurrentUser"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/permissions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Permisos efectivos en la organización activa
         * @description Permisos administrativos del usuario según sus roles vigentes, con alcance de organización o la lista de propiedades enteras y la de espacios (cada uno cubre su subárbol). La interfaz muestra solo lo permitido; el servidor igual los verifica en cada operación.
         */
        get: operations["getMyPermissions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar los miembros de la organización activa */
        get: operations["listMembers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/members/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Dar de baja a un miembro
         * @description Termina la membresía y sus roles con efecto en la solicitud siguiente. No se puede dar de baja al último administrador (409 last_administrator).
         */
        delete: operations["removeMember"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/members/{userId}/role-assignments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Asignar un rol a un miembro
         * @description Rol con alcance de organización, de una propiedad o de un espacio (con su subárbol), con vigencia opcional.
         */
        post: operations["assignRole"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/members/{userId}/role-assignments/{assignmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Revocar un rol de un miembro
         * @description No se puede revocar el último rol de administrador vigente de la organización (409 last_administrator).
         */
        delete: operations["revokeRole"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/organization": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Organización activa */
        get: operations["getOrganization"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/people/lookup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Buscar una persona por documento
         * @description Busca en todo el padrón por tipo, país emisor y número (normalizado). Devuelve la ficha para reutilizarla o corregirla, sin decir en qué organizaciones está. Limitada por usuario y auditada.
         */
        post: operations["lookupPerson"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/organizations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Crear una organización
         * @description Crea la organización y la invitación de su primer administrador, que se devuelve en administratorInvitation. Solo para el operador de plataforma.
         */
        post: operations["createOrganization"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/organizations/{organizationId}/administrator-invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Emitir una nueva invitación de administrador
         * @description Para cuando la invitación del primer administrador se perdió o venció. Solo para el operador de plataforma.
         */
        post: operations["reissueAdministratorInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/system-log": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar el log de sistema
         * @description Advertencias y errores de la API y de los procesos de fondo, del más reciente al más antiguo, con filtros por nivel, rango [from, to) y código de referencia (correlationId). Solo para el operador de plataforma.
         */
        get: operations["listSystemLog"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reservations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener una reserva */
        get: operations["getReservation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reservations/{id}/approval": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Aprobar una reserva
         * @description Solo una pendiente (409 reservation_state) que no se pise con otra aprobada del mismo espacio (409 reservation_overlap). Desde ese momento, sus autorizados tienen acceso al espacio durante la franja.
         */
        post: operations["approveReservation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reservations/{id}/cancellation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancelar una reserva
         * @description Una pendiente o aprobada. Si estaba aprobada, sus autorizados pierden el acceso.
         */
        post: operations["cancelReservation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reservations/{id}/guests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sumar un autorizado
         * @description Una persona del padrón de la propiedad. Con la reserva aprobada, entra al espacio durante la franja.
         */
        post: operations["addReservationGuest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reservations/{id}/guests/{subjectId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Quitar un autorizado */
        delete: operations["removeReservationGuest"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reservations/{id}/rejection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Rechazar una reserva
         * @description Solo una pendiente, con una nota opcional.
         */
        post: operations["rejectReservation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/schedules/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener un horario */
        get: operations["getSchedule"];
        /** Modificar un horario */
        put: operations["updateSchedule"];
        post?: never;
        /**
         * Eliminar un horario
         * @description Solo si ningún otorgamiento lo usa (409 schedule_in_use).
         */
        delete: operations["deleteSchedule"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las propiedades
         * @description Con alcance de propiedad, solo las propiedades del alcance.
         */
        get: operations["listSites"];
        put?: never;
        /**
         * Crear una propiedad
         * @description Exige sites.manage con alcance de organización. Crea también la raíz de su árbol de espacios, con el mismo nombre.
         */
        post: operations["createSite"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Obtener una propiedad
         * @description Una propiedad fuera del alcance responde igual que una inexistente (404).
         */
        get: operations["getSite"];
        /**
         * Modificar una propiedad
         * @description Una propiedad visible pero fuera del alcance de sites.manage responde 403; una no visible, 404. Un nombre nuevo también renombra la raíz de su árbol de espacios.
         */
        put: operations["updateSite"];
        post?: never;
        /**
         * Eliminar una propiedad
         * @description Exige sites.manage con alcance de organización. Solo una propiedad vacía, que no tenga nada más que su raíz en ningún módulo; se elimina con su raíz. Si tiene algo, 409 site_not_empty con lo que tiene.
         */
        delete: operations["deleteSite"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/access-events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar los eventos de acceso de una propiedad
         * @description Del más reciente al más antiguo por el instante en que ocurrieron, con filtros opcionales por punto, sujeto y rango [from, to). Páginas de hasta 100 (50 por defecto); nextCursor pide la siguiente.
         */
        get: operations["listAccessEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/access-points": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar los puntos de acceso de una propiedad
         * @description Ordenados por el peso de su categoría, la posición y el nombre. Con alcance de espacio, solo los que dan acceso a ese espacio o a sus descendientes.
         */
        get: operations["listAccessPoints"];
        put?: never;
        /**
         * Crear un punto de acceso
         * @description El espacio al que da acceso y el de origen deben ser de la misma propiedad; el modo de fallo es obligatorio. Con alcance de espacio, el espacio al que da acceso tiene que estar en el subárbol del alcance.
         */
        post: operations["createAccessPoint"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/credentials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las credenciales de una propiedad
         * @description Opcionalmente, solo las de un sujeto. Sin el valor ni su hash.
         */
        get: operations["listCredentials"];
        put?: never;
        /**
         * Registrar una credencial
         * @description Control RF, tarjeta o PIN de un sujeto de la propiedad. Se guarda solo el HMAC del valor con la clave de la propiedad; el valor no se devuelve nunca.
         */
        post: operations["createCredential"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/devices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar los dispositivos de una propiedad
         * @description Ordenados por nombre, con su estado, sus puntos de acceso, el último contacto y las versiones.
         */
        get: operations["listDevices"];
        put?: never;
        /**
         * Registrar un dispositivo
         * @description Queda pendiente con un código de reclamo de un solo uso que vence a los 7 días. El código solo aparece en esta respuesta.
         */
        post: operations["createDevice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/grants": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar los otorgamientos de una propiedad
         * @description Opcionalmente, solo los de un sujeto.
         */
        get: operations["listGrants"];
        put?: never;
        /**
         * Crear un otorgamiento
         * @description Sujeto, destino y horario tienen que ser de la propiedad. El máximo de usos solo vale para permisos.
         */
        post: operations["createGrant"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/groups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las ocupaciones de una propiedad
         * @description Cada ocupación con su titular, integrantes, espacios ocupados y delegaciones.
         */
        get: operations["listGroups"];
        put?: never;
        /**
         * Crear una ocupación en un espacio
         * @description Con su titular, una persona de la propiedad, y el primer espacio que ocupa, con vigencia opcional (D-47). El espacio tiene que ser de la propiedad y no ser común ni la raíz. La ocupación no tiene nombre ni tipo.
         */
        post: operations["createGroup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/reservations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las reservas de una propiedad
         * @description Opcionalmente, solo las de un espacio y las que se cruzan con [from, to). Ordenadas por inicio.
         */
        get: operations["listReservations"];
        put?: never;
        /**
         * Pedir una reserva
         * @description Para un espacio común que requiere reserva, a nombre de una persona de la propiedad (D-46). La ocupación sale de la persona: si integra varias, hay que indicar una (400 unit_required); si ninguna, 400 requester_without_unit. El sistema calcula la franja en la hora de la propiedad desde el día, la hora de inicio (por horas) y la cantidad, dentro del máximo y del horario del espacio. Queda pendiente hasta que el administrador la apruebe.
         */
        post: operations["createReservation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/schedules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar los horarios de una propiedad */
        get: operations["listSchedules"];
        put?: never;
        /**
         * Crear un horario
         * @description Ventanas con días (monday … sunday) y horas HH:mm de inicio y fin (fin exclusivo, hasta 24:00).
         */
        post: operations["createSchedule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/spaces": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar los espacios de una propiedad
         * @description En orden de árbol: cada espacio después de su padre y los hermanos por el peso de su categoría, la posición y el nombre. Con alcance de espacio, solo ese espacio y sus descendientes.
         */
        get: operations["listSpaces"];
        put?: never;
        /**
         * Crear un espacio
         * @description El padre es obligatorio: la raíz se crea, se renombra y se elimina con la propiedad. Con alcance de espacio, el padre tiene que estar en el subárbol del alcance.
         */
        post: operations["createSpace"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sites/{siteId}/subjects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar los sujetos de una propiedad
         * @description Ordenados por apellidos y nombres de su persona, con su resumen (nombre y documento). Los sujetos anteriores al padrón llegan con recordComplete en falso y sin persona, al final.
         */
        get: operations["listSubjects"];
        put?: never;
        /**
         * Registrar un sujeto con su persona
         * @description Exige además people.manage. Si el documento ya está en el padrón, vincula a esa persona y actualiza su ficha con lo enviado; si esa persona ya tiene un sujeto en la propiedad, 409 person_already_in_site.
         */
        post: operations["createSubject"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/space-categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las categorías del árbol
         * @description Ordenadas por peso y nombre, con la cantidad de espacios y puertas que usan cada una. La primera lectura de una organización crea las categorías por omisión.
         */
        get: operations["listSpaceCategories"];
        put?: never;
        /**
         * Crear una categoría del árbol
         * @description Requiere gestionar espacios en toda la organización.
         */
        post: operations["createSpaceCategory"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/space-categories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Modificar una categoría del árbol
         * @description Cambia nombre y peso, también de las categorías por omisión. Requiere gestionar espacios en toda la organización.
         */
        put: operations["updateSpaceCategory"];
        post?: never;
        /**
         * Eliminar una categoría del árbol
         * @description Solo una categoría propia que no usa ningún espacio ni puerta. Requiere gestionar espacios en toda la organización.
         */
        delete: operations["deleteSpaceCategory"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/spaces/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Obtener un espacio
         * @description Un espacio fuera del alcance responde igual que uno inexistente (404).
         */
        get: operations["getSpace"];
        /**
         * Modificar un espacio
         * @description Cambia nombre, tipo y marca de espacio común; la propiedad y el padre no cambian. De la raíz solo cambia la marca de espacio común: su nombre es el de la propiedad.
         */
        put: operations["updateSpace"];
        post?: never;
        /**
         * Eliminar un espacio
         * @description Sin withContents, solo sin espacios hijos, puntos de acceso relacionados, otorgamientos ni roles o invitaciones pendientes que lo tengan como alcance (409 space_has_dependents). Con withContents=true borra en una transacción el espacio, sus descendientes, las puertas que dan a ellos y lo que otros módulos tienen de ellos (D-52); exige el rol administrador con alcance de la organización o de la propiedad (403). Los dispositivos se desasignan y los eventos se conservan. La raíz se elimina solo con su propiedad (409 space_root_managed).
         */
        delete: operations["deleteSpace"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/spaces/{id}/access-path": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Obtener el camino a un espacio
         * @description Puntos de acceso que dan acceso al espacio o a sus ancestros, desde la raíz y, a igual profundidad, por nombre. Con alcance de espacio, el camino se devuelve completo.
         */
        get: operations["getAccessPath"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/spaces/{id}/deletion-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Vista previa del borrado con contenido
         * @description Cuántos espacios, puntos de acceso, otorgamientos, autorizaciones, ocupaciones (afectadas y que dejan de existir), reservas, asignaciones de rol, invitaciones pendientes y dispositivos afectaría borrar el espacio con su contenido, sin datos personales y sin cambiar nada (D-52). Mismas condiciones que el borrado con contenido.
         */
        get: operations["getSpaceDeletionPreview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/spaces/{id}/reservation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Configurar la reserva de un espacio común
         * @description Si el espacio común requiere reserva y a quién alcanza: guests (solo invitados) o everyone (todos) (D-43). Con reserva, sus reglas de tiempo (D-46): por horas (máximo de 1 a 24, con un horario habilitado que puede pasar la medianoche) o por días (máximo de 1 a 30). Solo espacios comunes. Las reservas aprobadas siguen valiendo hasta su fin aunque deje de requerirla.
         */
        put: operations["setSpaceReservation"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/subjects/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener un sujeto */
        get: operations["getSubject"];
        /**
         * Cambiar el alias de un sujeto
         * @description Sin alias, el sujeto se muestra como "Apellidos, Nombres" de su persona.
         */
        put: operations["updateSubject"];
        post?: never;
        /**
         * Eliminar un sujeto
         * @description Solo sin credenciales ni otorgamientos (409 subject_in_use). La persona queda en el padrón.
         */
        delete: operations["deleteSubject"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/subjects/{id}/person": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Leer la ficha de la persona de un sujeto
         * @description Ficha completa, auditada. 404 si el sujeto no existe en la organización activa o todavía no tiene ficha.
         */
        get: operations["getSubjectPerson"];
        /**
         * Completar o corregir la ficha de la persona de un sujeto
         * @description La corrección vale para la persona en toda la plataforma. Si el documento pasa a ser el de otra persona, 409 person_document_in_use. Para un sujeto sin ficha, la completa (y reutiliza la persona si el documento ya existe; 409 person_already_in_site si esa persona ya tiene otro sujeto en la propiedad).
         */
        put: operations["saveSubjectPerson"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/subjects/{subjectId}/groups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ocupaciones de una persona
         * @description Las ocupaciones que integra, con su rol en cada una.
         */
        get: operations["listSubjectGroups"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AcceptInvitationRequest: {
            password: null | string;
            token: null | string;
        };
        AcceptInvitationResponse: {
            /** Format: uuid */
            organizationId: string;
            /** Format: uuid */
            userId: string;
        };
        AccessEventDto: {
            /** Format: uuid */
            accessPointId: string;
            /** Format: uuid */
            credentialId: null | string;
            decision: string;
            /** Format: uuid */
            deviceId: string;
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            occurredAt: string;
            /** Format: int32 */
            policyVersion: null | number;
            reason: string;
            /** Format: date-time */
            receivedAt: string;
            /** Format: uuid */
            siteId: string;
            /** Format: uuid */
            subjectId: null | string;
        };
        AccessEventPage: {
            items: components["schemas"]["AccessEventDto"][];
            nextCursor: null | string;
        };
        AccessPathEntryDto: {
            failMode: string;
            /** Format: uuid */
            fromSpaceId: null | string;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: uuid */
            siteId: string;
            /** Format: int32 */
            toSpaceDepth: number;
            /** Format: uuid */
            toSpaceId: string;
            type: string;
        };
        AccessPointDto: {
            /** Format: uuid */
            categoryId: string;
            failMode: string;
            /** Format: uuid */
            fromSpaceId: null | string;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: int32 */
            position: null | number;
            /** Format: uuid */
            siteId: string;
            /** Format: uuid */
            toSpaceId: string;
            type: string;
            /** Format: int32 */
            weight: number;
        };
        AccessPointRequest: {
            /** Format: uuid */
            categoryId: null | string;
            /** @enum {null|string} */
            failMode: "fail_safe" | "fail_secure" | null;
            /** Format: uuid */
            fromSpaceId: null | string;
            name: null | string;
            /** Format: int32 */
            position: null | number;
            /** Format: uuid */
            toSpaceId: null | string;
            /** @enum {null|string} */
            type: "door" | "gate" | "barrier" | "turnstile" | "elevator" | null;
        };
        AddMemberRequest: {
            /** @enum {null|string} */
            role: null | "member" | "co_holder";
            /** Format: uuid */
            subjectId: null | string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        AddReservationGuestRequest: {
            /** Format: uuid */
            subjectId: null | string;
        };
        AddressDto: {
            apartment: null | string;
            city: null | string;
            country: null | string;
            floor: null | string;
            number: null | string;
            postalCode: null | string;
            province: null | string;
            street: null | string;
        };
        AdministratorInvitationRequest: {
            email: null | string;
        };
        AssignAccessPointsRequest: {
            accessPointIds: null | string[];
        };
        AssignRoleRequest: {
            role: null | string;
            scopeType: null | string;
            /** Format: uuid */
            siteId: null | string;
            /** Format: uuid */
            spaceId: null | string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        AuditChangeDto: {
            entityId: null | string;
            entityName: null | string;
            entityType: string;
            fields: components["schemas"]["AuditFieldDto"][];
            kind: string;
        };
        AuditFieldDto: {
            after: null | string;
            before: null | string;
            name: string;
            personal: boolean;
        };
        AuditRetentionDto: {
            /** Format: int32 */
            operationDays: number;
        };
        ChangeRoleRequest: {
            /** @enum {null|string} */
            role: "member" | "co_holder" | null;
        };
        ClaimRequest: {
            certificateRequest: null | string;
            claimCode: null | string;
        };
        CompiledPolicy: {
            /** Format: uuid */
            accessPointId: string;
            credentials: components["schemas"]["PolicyCredential"][];
            entries: components["schemas"]["PolicyEntry"][];
            /** Format: int32 */
            format: number;
            hash: null | string;
            offsets: components["schemas"]["PolicyOffset"][];
            /** Format: uuid */
            siteId: string;
            timeZone: string;
            windows: components["schemas"]["PolicyWindow"][][];
        };
        CreateCredentialRequest: {
            /** Format: uuid */
            subjectId: null | string;
            /** @enum {null|string} */
            type: "rf" | "card" | "pin" | null;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
            value: null | string;
        };
        CreatedOrganizationResponse: {
            administratorInvitation: null | components["schemas"]["IssuedInvitation"];
            /** Format: uuid */
            id: string;
            name: string;
            status: string;
        };
        CreateGrantRequest: {
            /** @enum {null|string} */
            effect: "allow" | "deny" | null;
            /** Format: int32 */
            maxUses: null | number;
            /** Format: uuid */
            scheduleId: null | string;
            /** Format: uuid */
            subjectId: null | string;
            /** Format: uuid */
            targetId: null | string;
            /** @enum {null|string} */
            targetType: "space" | "access_point" | null;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        CreateGroupRequest: {
            /** Format: uuid */
            holderSubjectId: null | string;
            /** Format: uuid */
            spaceId: null | string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        CreateOrganizationRequest: {
            administratorEmail: null | string;
            name: null | string;
        };
        CreateReservationRequest: {
            /** Format: date */
            date: null | string;
            /** Format: int32 */
            quantity: null | number;
            /** Format: uuid */
            requestedBy: null | string;
            /** Format: uuid */
            spaceId: null | string;
            /** Format: int32 */
            startHour: null | number;
            /** Format: uuid */
            unitId: null | string;
        };
        CreateSiteRequest: {
            configuration: null | components["schemas"]["JsonElement"];
            name: null | string;
            timeZone: null | string;
            /** @enum {null|string} */
            type: "building" | "gated_community" | "company" | "house" | null;
        };
        CreateSpaceRequest: {
            /** Format: uuid */
            categoryId: null | string;
            isCommon: null | boolean;
            name: null | string;
            /** Format: uuid */
            parentId: null | string;
            /** Format: int32 */
            position: null | number;
            /** @enum {null|string} */
            type: "site" | "building" | "floor" | "unit" | "common_area" | "car_park" | "parking" | "lot" | "zone" | null;
        };
        CreateSubjectRequest: {
            alias: null | string;
            person: null | components["schemas"]["PersonRecordDto"];
        };
        CredentialDto: {
            /** Format: uuid */
            id: string;
            origin: string;
            /** Format: uuid */
            siteId: string;
            /** Format: uuid */
            subjectId: string;
            suspended: boolean;
            type: string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        CredentialSuspensionRequest: {
            suspended: null | boolean;
        };
        CurrentUserInfo: {
            /** Format: uuid */
            activeOrganizationId: null | string;
            email: string;
            /** Format: uuid */
            id: string;
            organizations: components["schemas"]["OrganizationSummary"][];
            platformOperator: boolean;
        };
        DelegateRequest: {
            /** Format: uuid */
            grantedBy: null | string;
            /** Format: uuid */
            subjectId: null | string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        DeviceClaim: {
            authorityCertificate: string;
            certificate: string;
            credentialKey: string;
            /** Format: uuid */
            deviceId: string;
            policyKey: string;
            /** Format: int32 */
            pollSeconds: number;
            /** Format: uuid */
            siteId: string;
        };
        DeviceDto: {
            accessPointIds: string[];
            /** Format: date-time */
            certificateExpiresAt: null | string;
            /** Format: date-time */
            claimExpiresAt: null | string;
            firmwareVersion: null | string;
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            lastSeenAt: null | string;
            name: string;
            /** Format: int32 */
            policyVersion: null | number;
            /** Format: int32 */
            reportedPolicyVersion: null | number;
            /** Format: uuid */
            siteId: string;
            status: string;
        };
        DeviceEventRequest: {
            /** Format: uuid */
            accessPointId: null | string;
            credential: null | string;
            decision: null | string;
            /** Format: uuid */
            id: null | string;
            /** Format: date-time */
            occurredAt: null | string;
            /** Format: int32 */
            policyVersion: null | number;
            reason: null | string;
        };
        DeviceEventsRequest: {
            events: null | components["schemas"]["DeviceEventRequest"][];
        };
        DevicePolicyResponse: {
            /** Format: uuid */
            deviceId: string;
            /** Format: int32 */
            format: number;
            /** Format: date-time */
            issuedAt: string;
            points: components["schemas"]["CompiledPolicy"][];
            /** Format: uuid */
            siteId: string;
            /** Format: int32 */
            version: number;
        };
        DeviceRequest: {
            name: null | string;
        };
        DocumentKeyDto: {
            documentNumber: null | string;
            documentType: null | string;
            issuingCountry: null | string;
        };
        GrantDto: {
            effect: string;
            /** Format: uuid */
            id: string;
            origin: string;
            /** Format: int32 */
            remainingUses: null | number;
            /** Format: uuid */
            scheduleId: null | string;
            /** Format: uuid */
            siteId: string;
            /** Format: uuid */
            subjectId: string;
            /** Format: uuid */
            targetId: string;
            targetType: string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        GroupGrantDto: {
            grant: components["schemas"]["GrantDto"];
            /** Format: uuid */
            subjectId: string;
        };
        HeartbeatRequest: {
            firmwareVersion: null | string;
            /** Format: int32 */
            policyVersion: null | number;
        };
        HeartbeatResult: {
            /** Format: int32 */
            policyVersion: number;
            /** Format: int32 */
            pollSeconds: number;
            /** Format: date-time */
            serverTime: string;
        };
        HttpValidationProblemDetails: {
            /** @description Código de error estable, para que el cliente decida qué hacer (por ejemplo, permission_denied). */
            code: string;
            /** @description Identificador de correlación de la solicitud; también viene en el encabezado X-Correlation-Id. */
            correlationId: string;
            detail?: null | string;
            errors?: {
                [key: string]: string[];
            };
            instance?: null | string;
            /** Format: int32 */
            status: null | number;
            title: null | string;
            type?: null | string;
        };
        IngestResult: {
            /** Format: int32 */
            accepted: number;
            /** Format: int32 */
            duplicates: number;
        };
        InviteRequest: {
            email: null | string;
            role: null | string;
            scopeType: null | string;
            /** Format: uuid */
            siteId: null | string;
            /** Format: uuid */
            spaceId: null | string;
        };
        IssuedDevice: {
            claimCode: string;
            /** Format: date-time */
            claimExpiresAt: string;
            device: components["schemas"]["DeviceDto"];
        };
        IssuedInvitation: {
            email: string;
            /** Format: date-time */
            expiresAt: string;
            /** Format: uuid */
            id: string;
            role: string;
            scopeType: string;
            /** Format: uuid */
            siteId: null | string;
            /** Format: uuid */
            spaceId: null | string;
            token: string;
        };
        JsonElement: unknown;
        MemberResponse: {
            email: string;
            roleAssignments: components["schemas"]["RoleAssignmentResponse"][];
            /** Format: uuid */
            userId: string;
        };
        OccupyRequest: {
            /** Format: uuid */
            spaceId: null | string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        OperationEntryDto: {
            action: string;
            /** Format: date-time */
            at: string;
            changes: components["schemas"]["AuditChangeDto"][];
            correlationId: null | string;
            entityId: null | string;
            entityName: null | string;
            entityType: string;
            /** Format: uuid */
            id: string;
            /** Format: int32 */
            result: number;
            /** Format: uuid */
            siteId: null | string;
            /** Format: uuid */
            userId: null | string;
        };
        OperationPageDto: {
            items: components["schemas"]["OperationEntryDto"][];
            nextCursor: null | string;
            ownOnly: boolean;
        };
        OrganizationDto: {
            /** Format: uuid */
            id: string;
            name: string;
            status: string;
        };
        OrganizationSummary: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        PermissionResponse: {
            name: string;
            organization: boolean;
            siteIds: string[];
            spaces: components["schemas"]["PermissionSpaceResponse"][];
        };
        PermissionSpaceResponse: {
            /** Format: uuid */
            siteId: string;
            /** Format: uuid */
            spaceId: string;
        };
        PermissionsResponse: {
            /** Format: uuid */
            organizationId: null | string;
            permissions: components["schemas"]["PermissionResponse"][];
        };
        PersonRecordDto: {
            address: null | components["schemas"]["AddressDto"];
            /** Format: date */
            birthDate: null | string;
            documentNumber: null | string;
            documentType: null | string;
            email: null | string;
            firstNames: null | string;
            issuingCountry: null | string;
            lastNames: null | string;
            nationality: null | string;
            phone: null | string;
            sex: null | string;
        };
        PolicyCredential: {
            /** @default false */
            document: boolean;
            /** Format: int64 */
            from: null | number;
            hash: string;
            pins?: null | number[];
            /** Format: int64 */
            to: null | number;
        };
        PolicyEntry: {
            /** Format: int32 */
            credential: number;
            deny: boolean;
            /** Format: int64 */
            from: null | number;
            /** Format: int64 */
            to: null | number;
            /** Format: int32 */
            uses: null | number;
            /** Format: int32 */
            window: null | number;
        };
        PolicyOffset: {
            /** Format: int64 */
            from: null | number;
            /** Format: int32 */
            seconds: number;
        };
        PolicyWindow: {
            /** Format: int32 */
            days: number;
            /** Format: int32 */
            from: number;
            /** Format: int32 */
            to: number;
        };
        ProblemDetails: {
            /** @description Código de error estable, para que el cliente decida qué hacer (por ejemplo, permission_denied). */
            code: string;
            /** @description Identificador de correlación de la solicitud; también viene en el encabezado X-Correlation-Id. */
            correlationId: string;
            detail?: null | string;
            instance?: null | string;
            /** Format: int32 */
            status: null | number;
            title: null | string;
            type?: null | string;
        };
        RefreshRequest: {
            /** Format: uuid */
            organizationId: null | string;
            refreshToken: null | string;
        };
        RejectReservationRequest: {
            note: null | string;
        };
        ReservationDto: {
            /** Format: date-time */
            decidedAt: null | string;
            /** Format: uuid */
            decidedBy: null | string;
            decisionNote: null | string;
            /** Format: date-time */
            endsAt: string;
            guestSubjectIds: string[];
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            requestedBy: string;
            /** Format: uuid */
            siteId: string;
            /** Format: uuid */
            spaceId: string;
            /** Format: date-time */
            startsAt: string;
            status: string;
            /** Format: uuid */
            unitId: string;
        };
        RoleAssignmentResponse: {
            /** Format: uuid */
            id: string;
            role: string;
            scopeType: string;
            /** Format: uuid */
            siteId: null | string;
            /** Format: uuid */
            spaceId: null | string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        ScheduleDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: uuid */
            siteId: string;
            windows: components["schemas"]["ScheduleWindowDto"][];
        };
        ScheduleRequest: {
            name: null | string;
            windows: null | components["schemas"]["ScheduleWindowRequest"][];
        };
        ScheduleWindowDto: {
            days: string[];
            from: string;
            to: string;
        };
        ScheduleWindowRequest: {
            days: null | string[];
            from: null | string;
            to: null | string;
        };
        SignInRequest: {
            email: null | string;
            /** Format: uuid */
            organizationId: null | string;
            password: null | string;
            refreshTokenInCookie?: null | boolean;
        };
        SignOutRequest: {
            refreshToken: null | string;
        };
        SimulationRequest: {
            /** Format: date-time */
            at: null | string;
            /** @enum {null|string} */
            credentialType: "rf" | "card" | "pin" | "document" | null;
            credentialValue: null | string;
            /** @enum {null|string} */
            documentType?: null | "dni" | "passport" | "foreign_id";
            issuingCountry?: null | string;
            pin?: null | string;
            /** @enum {null|string} */
            presentation?: null | "scanned" | "typed";
        };
        SimulationResultDto: {
            decision: string;
            policyHash: string;
            reason: string;
        };
        SiteDto: {
            configuration: components["schemas"]["JsonElement"];
            /** Format: date-time */
            createdAt: string;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: uuid */
            organizationId: string;
            timeZone: string;
            type: string;
            /** Format: date-time */
            updatedAt: string;
        };
        SpaceCategoryDto: {
            defaultKey: null | string;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: int32 */
            usageCount: number;
            /** Format: int32 */
            weight: number;
        };
        SpaceCategoryRequest: {
            name: null | string;
            /** Format: int32 */
            weight: null | number;
        };
        SpaceDeletionPreviewDto: {
            /** Format: int32 */
            accessPoints: number;
            /** Format: int32 */
            affectedOccupancies: number;
            /** Format: int32 */
            authorizations: number;
            /** Format: int32 */
            devices: number;
            /** Format: int32 */
            grants: number;
            /** Format: int32 */
            invitations: number;
            /** Format: int32 */
            removedOccupancies: number;
            /** Format: int32 */
            reservations: number;
            /** Format: int32 */
            roleAssignments: number;
            /** Format: int32 */
            spaces: number;
        };
        SpaceDto: {
            ancestorIds: string[];
            /** Format: uuid */
            categoryId?: null | string;
            /** Format: int32 */
            depth: number;
            /** Format: uuid */
            id: string;
            isCommon: boolean;
            name: string;
            /** Format: uuid */
            parentId: null | string;
            /** Format: int32 */
            position?: null | number;
            /** Format: time */
            reservationClosesAt?: null | string;
            /** Format: int32 */
            reservationMax?: null | number;
            /** Format: time */
            reservationOpensAt?: null | string;
            /** @default false */
            reservationRequired: boolean;
            reservationScope?: null | string;
            reservationUnit?: null | string;
            /** Format: uuid */
            siteId: string;
            type: string;
            /**
             * Format: int32
             * @default 0
             */
            weight: number;
        };
        SpaceReservationRequest: {
            /** Format: time */
            closesAt: null | string;
            /** Format: int32 */
            maxQuantity: null | number;
            /** Format: time */
            opensAt: null | string;
            required: null | boolean;
            /** @enum {null|string} */
            scope: null | "guests" | "everyone";
            /** @enum {null|string} */
            unit: null | "hours" | "days";
        };
        SubjectDto: {
            alias: string;
            customAlias: null | string;
            /** Format: uuid */
            id: string;
            kind: string;
            person: null | components["schemas"]["SubjectPersonDto"];
            recordComplete: boolean;
            /** Format: uuid */
            siteId: string;
        };
        SubjectPersonDto: {
            documentNumber: string;
            documentType: string;
            firstNames: string;
            issuingCountry: string;
            lastNames: string;
        };
        SubjectUnitDto: {
            /** Format: uuid */
            holderSubjectId: string;
            role: string;
            spaceIds: string[];
            /** Format: uuid */
            unitId: string;
        };
        SystemEntryDto: {
            /** Format: date-time */
            at: string;
            category: string;
            correlationId: null | string;
            exception: null | string;
            /** Format: uuid */
            id: string;
            level: string;
            message: string;
            /** Format: uuid */
            organizationId: null | string;
            process: string;
        };
        SystemPageDto: {
            items: components["schemas"]["SystemEntryDto"][];
            nextCursor: null | string;
        };
        TokenResponse: {
            accessToken: string;
            /** Format: int32 */
            expiresIn: number;
            /** Format: uuid */
            organizationId: null | string;
            refreshToken: null | string;
            tokenType: string;
        };
        UnitDelegationDto: {
            /** Format: uuid */
            grantedBy: string;
            /** Format: uuid */
            id: string;
            inForce: boolean;
            /** Format: date-time */
            revokedAt: null | string;
            /** Format: uuid */
            subjectId: string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        UnitDto: {
            delegations: components["schemas"]["UnitDelegationDto"][];
            /** Format: uuid */
            holderSubjectId: string;
            /** Format: uuid */
            id: string;
            members: components["schemas"]["UnitMemberDto"][];
            occupancies: components["schemas"]["UnitOccupancyDto"][];
            /** Format: uuid */
            siteId: string;
        };
        UnitManagersDto: {
            fullViewers: string[];
            managers: string[];
        };
        UnitMemberDto: {
            /** Format: uuid */
            id: string;
            role: string;
            /** Format: uuid */
            subjectId: string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        UnitOccupancyDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            spaceId: string;
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        UpdateAuditRetentionRequest: {
            /** Format: int32 */
            operationDays: null | number;
        };
        UpdateCredentialRequest: {
            /** Format: date-time */
            validFrom: null | string;
            /** Format: date-time */
            validUntil: null | string;
        };
        UpdateSiteRequest: {
            configuration: null | components["schemas"]["JsonElement"];
            name: null | string;
            timeZone: null | string;
        };
        UpdateSpaceRequest: {
            /** Format: uuid */
            categoryId: null | string;
            isCommon: null | boolean;
            name: null | string;
            /** Format: int32 */
            position: null | number;
            /** @enum {null|string} */
            type: "site" | "building" | "floor" | "unit" | "common_area" | "car_park" | "parking" | "lot" | "zone" | null;
        };
        UpdateSubjectRequest: {
            alias: null | string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getAccessPoint: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPointDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateAccessPoint: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessPointRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPointDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteAccessPoint: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getAccessPointPolicy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompiledPolicy"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    simulateAccess: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SimulationRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SimulationResultDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listOperations: {
        parameters: {
            query?: {
                action?: string;
                cursor?: string;
                entityType?: string;
                from?: string;
                limit?: number;
                siteId?: string;
                to?: string;
                userId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OperationPageDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getAuditRetention: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuditRetentionDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateAuditRetention: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAuditRetentionRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuditRetentionDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    signOut: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignOutRequest"];
            };
        };
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    refreshToken: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RefreshRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenResponse"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    signIn: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignInRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenResponse"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Demasiados intentos; reintentar más tarde (too_many_requests). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getCredential: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CredentialDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateCredential: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCredentialRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CredentialDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteCredential: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    setCredentialSuspension: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CredentialSuspensionRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CredentialDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    claimDevice: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClaimRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeviceClaim"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Demasiados intentos; reintentar más tarde (too_many_requests). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    sendDeviceEvents: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeviceEventsRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IngestResult"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deviceHeartbeat: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HeartbeatRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HeartbeatResult"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getDevicePolicy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DevicePolicyResponse"];
                };
            };
            /** @description Sin cambios: el cliente ya tiene la versión vigente. */
            304: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeviceDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeviceRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeviceDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    assignDeviceAccessPoints: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssignAccessPointsRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeviceDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    issueDeviceClaimCode: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssuedDevice"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    revokeDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeviceDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getGrant: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GrantDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteGrant: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getGroup: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteGroup: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    addGroupDelegation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DelegateRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    revokeGroupDelegation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                delegationId: string;
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listGroupGrants: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroupGrantDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    transferGroupHolder: {
        parameters: {
            query?: {
                membershipId?: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getGroupManagers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitManagersDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    addGroupMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddMemberRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    removeGroupMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                membershipId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    changeGroupMemberRole: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                membershipId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangeRoleRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    addGroupOccupancy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OccupyRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    removeGroupOccupancy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                occupancyId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InviteRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssuedInvitation"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    acceptInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AcceptInvitationRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AcceptInvitationResponse"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Demasiados intentos; reintentar más tarde (too_many_requests). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getCurrentUser: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentUserInfo"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getMyPermissions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PermissionsResponse"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listMembers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberResponse"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    removeMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    assignRole: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssignRoleRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoleAssignmentResponse"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    revokeRole: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                assignmentId: string;
                userId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getOrganization: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrganizationDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    lookupPerson: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentKeyDto"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PersonRecordDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Demasiados intentos; reintentar más tarde (too_many_requests). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createOrganization: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateOrganizationRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedOrganizationResponse"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    reissueAdministratorInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                organizationId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdministratorInvitationRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssuedInvitation"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSystemLog: {
        parameters: {
            query?: {
                correlationId?: string;
                cursor?: string;
                from?: string;
                level?: string;
                limit?: number;
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemPageDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getReservation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    approveReservation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    cancelReservation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    addReservationGuest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddReservationGuestRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    removeReservationGuest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    rejectReservation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RejectReservationRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScheduleDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScheduleRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScheduleDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSites: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createSite: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSiteRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getSite: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateSite: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSiteRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteSite: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listAccessEvents: {
        parameters: {
            query?: {
                accessPointId?: string;
                cursor?: string;
                from?: string;
                limit?: number;
                subjectId?: string;
                to?: string;
            };
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessEventPage"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listAccessPoints: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPointDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createAccessPoint: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessPointRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPointDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listCredentials: {
        parameters: {
            query?: {
                subjectId?: string;
            };
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CredentialDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createCredential: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCredentialRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CredentialDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listDevices: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeviceDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeviceRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssuedDevice"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listGrants: {
        parameters: {
            query?: {
                subjectId?: string;
            };
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GrantDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createGrant: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateGrantRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GrantDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listGroups: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createGroup: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateGroupRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnitDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listReservations: {
        parameters: {
            query?: {
                from?: string;
                spaceId?: string;
                to?: string;
            };
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createReservation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateReservationRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReservationDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSchedules: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScheduleDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScheduleRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScheduleDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSpaces: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createSpace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSpaceRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSubjects: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createSubject: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                siteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSubjectRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSpaceCategories: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceCategoryDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    createSpaceCategory: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SpaceCategoryRequest"];
            };
        };
        responses: {
            /** @description Recurso creado. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceCategoryDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateSpaceCategory: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SpaceCategoryRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceCategoryDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteSpaceCategory: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getSpace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateSpace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSpaceRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteSpace: {
        parameters: {
            query?: {
                withContents?: boolean;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getAccessPath: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPathEntryDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getSpaceDeletionPreview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceDeletionPreviewDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    setSpaceReservation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SpaceReservationRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SpaceDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getSubject: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    updateSubject: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSubjectRequest"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    deleteSubject: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta, sin contenido. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    getSubjectPerson: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PersonRecordDto"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    saveSubjectPerson: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PersonRecordDto"];
            };
        };
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectDto"];
                };
            };
            /** @description Solicitud inválida: el detalle de cada campo viene en errors. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["HttpValidationProblemDetails"];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflicto con el estado actual; el código indica cuál. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    listSubjectGroups: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                subjectId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Operación correcta. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectUnitDto"][];
                };
            };
            /** @description Falta el token de acceso, es inválido o venció (authentication_required), o las credenciales no son válidas. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Sin organización activa (organization_context_required) o sin permiso para la operación (permission_denied). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description El recurso no existe o no es visible para el usuario. */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Error inesperado; el identificador de correlación sirve para buscarlo en los logs. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
}
