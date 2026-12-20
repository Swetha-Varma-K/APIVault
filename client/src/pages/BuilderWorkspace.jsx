import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getCollections } from '../services/collectionService';
import RequestBuilder from '../components/RequestBuilder';
import ResponseViewer from '../components/ResponseViewer';

const BuilderWorkspace = () => {
  const location = useLocation();
  const prefillRequest = location.state?.prefillRequest || null;

  const [collections, setCollections] = useState([]);
  const [response, setResponse] = useState(null);
  const [execError, setExecError] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);

  useEffect(() => {
    getCollections()
      .then(setCollections)
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <RequestBuilder
        initialRequest={prefillRequest}
        collections={collections}
        onResponse={(res) => {
          setExecError(null);
          setResponse(res);
        }}
        onExecutionError={(err) => {
          setResponse(null);
          setExecError(err);
        }}
        isExecuting={isExecuting}
        setIsExecuting={setIsExecuting}
      />

      <ResponseViewer
        response={response}
        error={execError}
        isLoading={isExecuting}
      />
    </div>
  );
};

export default BuilderWorkspace;
